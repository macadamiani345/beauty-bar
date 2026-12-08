import { Logger } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { OrderStatus } from '../../generated/prisma/enums';
import type { PaymentInfo } from '../payments/payment-gateway';
import { PrismaService } from '../prisma/prisma.service';
import { OrderPaymentsService } from './order-payments.service';

/*
 * Los casos comunes (pagar, notificaciones repetidas, reembolsos, orden vencida
 * con y sin stock) están en test/payments.e2e-spec.ts contra Postgres real.
 * Acá van los que no se pueden provocar de forma confiable en un e2e, como
 * dos notificaciones que se cruzan en el momento justo.
 */

const ORDER_ID = '3f1c2a9e-8b7d-4c51-9a3e-2f6d1b0c7e45';

function pago(overrides: Partial<PaymentInfo> = {}): PaymentInfo {
  return {
    id: 'pago-2',
    status: 'approved',
    statusDetail: 'accredited',
    orderId: ORDER_ID,
    amount: 100,
    currency: 'ARS',
    ...overrides,
  };
}

function createPrismaMock() {
  const prisma = {
    order: {
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      updateMany: jest.fn(),
    },
    orderItem: { findMany: jest.fn() },
    product: { updateMany: jest.fn() },
    $transaction: jest.fn(),
  };
  // La transacción usa el mismo cliente simulado.
  prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

describe('OrderPaymentsService.applyPayment', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let service: OrderPaymentsService;
  let logError: jest.SpyInstance;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new OrderPaymentsService(prisma as unknown as PrismaService);
    logError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  const orden = (status: OrderStatus, paymentId: string | null) => ({
    id: ORDER_ID,
    status,
    total: new Prisma.Decimal('100'),
    paymentId,
  });

  it('ignora un pago sin external_reference sin consultar la base', async () => {
    await expect(service.applyPayment(pago({ orderId: null }))).resolves.toBe(
      'ignored',
    );
    expect(prisma.order.findUnique).not.toHaveBeenCalled();
  });

  it('en una orden pagada con otro pago, ignora un pago no aprobado sin tocarla', async () => {
    prisma.order.findUnique.mockResolvedValue(
      orden(OrderStatus.PAID, 'pago-1'),
    );

    await expect(
      service.applyPayment(pago({ status: 'rejected' })),
    ).resolves.toBe('ignored');
    expect(prisma.order.updateMany).not.toHaveBeenCalled();
    expect(logError).not.toHaveBeenCalled();
  });

  describe('orden vencida que otra notificación reactiva al mismo tiempo', () => {
    beforeEach(() => {
      prisma.order.findUnique.mockResolvedValue(
        orden(OrderStatus.CANCELLED, null),
      );
      // Ni PENDING → PAID ni CANCELLED → PAID: la otra notificación ganó.
      prisma.order.updateMany.mockResolvedValue({ count: 0 });
    });

    it('si la reactivó otro pago, avisa que este hay que reembolsarlo', async () => {
      prisma.order.findUniqueOrThrow.mockResolvedValue({
        status: OrderStatus.PAID,
        paymentId: 'pago-1',
      });

      await expect(service.applyPayment(pago())).resolves.toBe('needs-refund');
      expect(logError).toHaveBeenCalledWith(
        expect.stringContaining('cobrada dos veces'),
      );
      // No se descuenta stock ni se pisa el pago que ya quedó aplicado.
      expect(prisma.product.updateMany).not.toHaveBeenCalled();
      expect(prisma.order.updateMany).toHaveBeenCalledTimes(2);
    });

    it('si la reactivó este mismo pago (notificación repetida), no hace nada más', async () => {
      prisma.order.findUniqueOrThrow.mockResolvedValue({
        status: OrderStatus.PAID,
        paymentId: 'pago-2',
      });

      await expect(service.applyPayment(pago())).resolves.toBe('already-paid');
      expect(logError).not.toHaveBeenCalled();
    });
  });

  it('un error inesperado de la base al reactivar no se confunde con falta de stock', async () => {
    prisma.order.findUnique.mockResolvedValue(
      orden(OrderStatus.CANCELLED, null),
    );
    prisma.order.updateMany.mockResolvedValue({ count: 0 });
    prisma.$transaction.mockRejectedValue(new Error('conexión perdida'));

    await expect(service.applyPayment(pago())).rejects.toThrow(
      'conexión perdida',
    );
    expect(prisma.order.findUniqueOrThrow).not.toHaveBeenCalled();
  });
});
