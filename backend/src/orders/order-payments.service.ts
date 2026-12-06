import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { OrderStatus } from '../../generated/prisma/enums';
import type { PaymentInfo } from '../payments/payment-gateway';
import { PrismaService } from '../prisma/prisma.service';

/** Qué pasó al aplicar un pago (para el log y los tests). */
export type PaymentOutcome =
  | 'paid' // PENDING → PAID
  | 'already-paid' // notificación repetida de un pago ya aplicado
  | 'reactivated' // orden vencida que se pagó igual y había stock: CANCELLED → PAID
  | 'needs-refund' // cobrado pero no se puede entregar: hay que reembolsar a mano
  | 'amount-mismatch' // el monto cobrado no coincide con el total
  | 'recorded' // pago no aprobado (rechazado, pendiente, reembolsado…): solo se registra
  | 'ignored'; // la orden no existe o el pago no corresponde a esta orden

const PAID_STATUSES: OrderStatus[] = [
  OrderStatus.PAID,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
];

/** Se lanza dentro de una transacción para deshacerla (falta stock al reactivar). */
class OutOfStock extends Error {}

/**
 * Aplica a una orden el estado de un pago informado por la pasarela.
 * Es idempotente: Mercado Pago puede repetir las notificaciones, y aplicar
 * dos veces el mismo pago no cambia nada. Cada paso es un UPDATE condicional
 * al estado actual, así que también es seguro frente al vencimiento automático.
 */
@Injectable()
export class OrderPaymentsService {
  private readonly logger = new Logger(OrderPaymentsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async applyPayment(payment: PaymentInfo): Promise<PaymentOutcome> {
    const orderId = payment.orderId;
    const order = orderId
      ? await this.prisma.order.findUnique({
          where: { id: orderId },
          select: { id: true, status: true, total: true, paymentId: true },
        })
      : null;
    if (!order) {
      this.logger.warn(
        `Pago ${payment.id} sin una orden conocida (external_reference=${orderId})`,
      );
      return 'ignored';
    }

    const samePayment = order.paymentId === payment.id;
    const alreadyPaid = PAID_STATUSES.includes(order.status);

    // La orden ya se pagó con otro pago: no se pisa.
    if (alreadyPaid && !samePayment) {
      if (payment.status === 'approved') {
        this.logger.error(
          `Orden ${order.id} cobrada dos veces (pagos ${order.paymentId} y ${payment.id}): reembolsar ${payment.id} a mano`,
        );
        return 'needs-refund';
      }
      return 'ignored';
    }

    if (payment.status !== 'approved') {
      return this.record(order.id, payment, alreadyPaid);
    }

    if (alreadyPaid) {
      return 'already-paid';
    }

    if (!this.amountMatches(payment, order.total)) {
      this.logger.error(
        `El pago ${payment.id} (${payment.amount} ${payment.currency}) no coincide con el total de la orden ${order.id} (${order.total.toString()} ARS): no se marca como pagada`,
      );
      await this.record(order.id, payment, false);
      return 'amount-mismatch';
    }

    // PENDING → PAID, solo si sigue PENDING (pudo vencer recién).
    const { count } = await this.prisma.order.updateMany({
      where: { id: order.id, status: OrderStatus.PENDING },
      data: paidData(payment),
    });
    if (count === 1) {
      return 'paid';
    }

    return this.reactivate(order.id, payment);
  }

  /**
   * La orden venció (CANCELLED, stock devuelto) pero el comprador pagó igual.
   * Si todavía hay stock, se reserva de nuevo y la orden pasa a PAID; si no,
   * queda cancelada y hay que reembolsar el pago a mano.
   */
  private async reactivate(
    orderId: string,
    payment: PaymentInfo,
  ): Promise<PaymentOutcome> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.order.updateMany({
          where: { id: orderId, status: OrderStatus.CANCELLED },
          data: paidData(payment),
        });
        if (count === 0) {
          throw new OutOfStock(); // ya no está CANCELLED: la aplicó otra notificación
        }
        const items = await tx.orderItem.findMany({
          where: { orderId },
          select: { productId: true, quantity: true },
          orderBy: { productId: 'asc' },
        });
        for (const { productId, quantity } of items) {
          const updated = await tx.product.updateMany({
            where: { id: productId, stock: { gte: quantity } },
            data: { stock: { decrement: quantity } },
          });
          if (updated.count === 0) {
            throw new OutOfStock();
          }
        }
      });
      this.logger.warn(
        `Orden vencida ${orderId} pagada con ${payment.id}: se reactivó y se reservó el stock de nuevo`,
      );
      return 'reactivated';
    } catch (error) {
      if (!(error instanceof OutOfStock)) throw error;
    }

    const current = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, paymentId: true },
    });
    if (PAID_STATUSES.includes(current.status)) {
      // Otra notificación la reactivó mientras tanto.
      if (current.paymentId === payment.id) return 'already-paid';
      this.logger.error(
        `Orden ${orderId} cobrada dos veces (pagos ${current.paymentId} y ${payment.id}): reembolsar ${payment.id} a mano`,
      );
      return 'needs-refund';
    }

    await this.record(orderId, payment, false);
    this.logger.error(
      `Orden ${orderId} pagada con ${payment.id} después de vencer y sin stock: reembolsar a mano`,
    );
    return 'needs-refund';
  }

  /** Guarda el id y el estado del pago sin cambiar el estado de la orden. */
  private async record(
    orderId: string,
    payment: PaymentInfo,
    alreadyPaid: boolean,
  ): Promise<PaymentOutcome> {
    await this.prisma.order.updateMany({
      // En una orden pagada solo se actualiza el estado de su propio pago (ej: refunded).
      // Y nunca se pisa el pago de una orden que ya está pagada.
      where: alreadyPaid
        ? { id: orderId, paymentId: payment.id }
        : { id: orderId, status: { notIn: PAID_STATUSES } },
      data: { paymentId: payment.id, paymentStatus: payment.status },
    });
    if (alreadyPaid) {
      this.logger.warn(
        `El pago ${payment.id} de la orden ${orderId} pasó a ${payment.status}`,
      );
    }
    return 'recorded';
  }

  private amountMatches(payment: PaymentInfo, total: Prisma.Decimal) {
    return (
      payment.currency === 'ARS' &&
      new Prisma.Decimal(String(payment.amount)).equals(total)
    );
  }
}

function paidData(payment: PaymentInfo) {
  return {
    status: OrderStatus.PAID,
    paymentId: payment.id,
    paymentStatus: payment.status,
  };
}
