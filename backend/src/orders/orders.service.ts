import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { OrderStatus } from '../../generated/prisma/enums';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { PaymentGateway } from '../payments/payment-gateway';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { FindAdminOrdersQueryDto } from './dto/find-admin-orders-query.dto';
import { previousStatuses } from './order-status';
import {
  EXPIRATION_BATCH_SIZE,
  PENDING_ORDER_TTL_MINUTES,
} from './orders.constants';

/** Lo que se devuelve de una orden: sin userId ni datos internos del pago. */
const orderSelect = {
  id: true,
  status: true,
  total: true,
  buyerName: true,
  buyerEmail: true,
  buyerPhone: true,
  createdAt: true,
  items: {
    select: {
      quantity: true,
      unitPrice: true,
      product: {
        select: { id: true, name: true, slug: true, imageUrl: true },
      },
    },
    orderBy: { product: { name: 'asc' } },
  },
} satisfies Prisma.OrderSelect;

/** Vista de admin: además, el usuario y los datos del pago. */
const adminOrderSelect = {
  ...orderSelect,
  userId: true,
  paymentId: true,
  paymentStatus: true,
  updatedAt: true,
} satisfies Prisma.OrderSelect;

type OrderWithItems = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentGateway: PaymentGateway,
  ) {}

  /**
   * Crea la orden (reservando el stock) y la preferencia de pago.
   * Devuelve la orden y la URL de pago a la que se redirige al comprador.
   * Si la pasarela falla, cancela la orden para liberar el stock y responde 503.
   */
  async create(dto: CreateOrderDto, userId?: string) {
    const order = await this.reserve(dto, userId);

    try {
      const { checkoutUrl } = await this.paymentGateway.createCheckout({
        orderId: order.id,
        items: order.items.map(({ product, quantity, unitPrice }) => ({
          productId: product.id,
          name: product.name,
          quantity,
          unitPrice,
        })),
        buyer: { name: order.buyerName, email: order.buyerEmail },
        expiresAt: new Date(
          order.createdAt.getTime() + PENDING_ORDER_TTL_MINUTES * 60_000,
        ),
      });
      return { ...order, paymentUrl: checkoutUrl };
    } catch (error) {
      this.logger.error(
        `No se pudo iniciar el pago de la orden ${order.id}; se cancela`,
        error instanceof Error ? error.stack : String(error),
      );
      await this.cancel(order.id).catch((cancelError: unknown) =>
        // Si tampoco se puede cancelar, la tarea de vencimiento la cancela después.
        this.logger.error(
          `No se pudo cancelar la orden ${order.id}`,
          cancelError instanceof Error
            ? cancelError.stack
            : String(cancelError),
        ),
      );
      throw new ServiceUnavailableException(
        'No se pudo iniciar el pago. Intentá de nuevo en unos minutos.',
      );
    }
  }

  /**
   * Crea la orden y descuenta el stock en una sola transacción: si algún
   * producto no está disponible o no alcanza el stock, no se guarda nada.
   * Los precios salen siempre de la base, nunca del cliente.
   */
  private async reserve(dto: CreateOrderDto, userId?: string) {
    const order = await this.prisma.$transaction(async (tx) => {
      const productIds = dto.items.map((item) => item.productId);
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        select: { id: true, name: true, price: true },
      });
      const productById = new Map(products.map((p) => [p.id, p]));

      const unavailable = productIds.filter((id) => !productById.has(id));
      if (unavailable.length > 0) {
        throw new BadRequestException(
          `Estos productos no existen o no están disponibles: ${unavailable.join(', ')}`,
        );
      }

      // Update condicional: descuenta solo si alcanza el stock. Es atómico, así que
      // dos compras simultáneas de la última unidad no pueden pasar las dos.
      // Se recorre en orden de id para que transacciones concurrentes bloqueen
      // las filas siempre en el mismo orden (evita deadlocks).
      const sortedItems = [...dto.items].sort((a, b) =>
        a.productId.localeCompare(b.productId),
      );
      const outOfStock: string[] = [];
      for (const { productId, quantity } of sortedItems) {
        const { count } = await tx.product.updateMany({
          where: { id: productId, isActive: true, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });
        if (count === 0) {
          outOfStock.push(productById.get(productId)!.name);
        }
      }
      if (outOfStock.length > 0) {
        // Lanzar dentro de la transacción la deshace: se devuelve el stock ya descontado.
        throw new ConflictException(
          `No hay stock suficiente de: ${outOfStock.join(', ')}`,
        );
      }

      const items = dto.items.map(({ productId, quantity }) => ({
        productId,
        quantity,
        unitPrice: productById.get(productId)!.price,
      }));
      const total = items.reduce(
        (sum, item) => sum.add(item.unitPrice.mul(item.quantity)),
        new Prisma.Decimal(0),
      );

      return tx.order.create({
        data: {
          userId: userId ?? null,
          total,
          buyerName: dto.buyerName,
          buyerEmail: dto.buyerEmail,
          buyerPhone: dto.buyerPhone ?? null,
          items: { create: items },
        },
        select: orderSelect,
      });
    });

    return toResponse(order);
  }

  /**
   * Cambia el estado de una orden respetando ORDER_STATUS_TRANSITIONS.
   * PAID no se acepta acá: solo lo registra la confirmación del pago.
   * CANCELLED devuelve el stock (ver cancel).
   */
  async updateStatus(id: string, status: OrderStatus) {
    if (status === OrderStatus.PAID) {
      throw new BadRequestException(
        'El estado PAID solo lo registra la confirmación del pago',
      );
    }
    if (status === OrderStatus.CANCELLED) {
      return this.cancel(id);
    }

    const order = await this.prisma.$transaction(async (tx) => {
      // El estado actual va en el WHERE: si otro proceso lo cambió, no se pisa.
      const { count } = await tx.order.updateMany({
        where: { id, status: { in: previousStatuses(status) } },
        data: { status },
      });
      if (count === 0) {
        await this.throwInvalidTransition(tx, id, status);
      }
      return tx.order.findUniqueOrThrow({
        where: { id },
        select: adminOrderSelect,
      });
    });

    return toResponse(order);
  }

  /**
   * Cancela una orden PENDING y devuelve su stock, en una transacción.
   * Si dos procesos cancelan la misma orden a la vez, solo uno devuelve el stock.
   */
  async cancel(id: string) {
    const order = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id, status: { in: previousStatuses(OrderStatus.CANCELLED) } },
        data: { status: OrderStatus.CANCELLED },
      });
      if (count === 0) {
        await this.throwInvalidTransition(tx, id, OrderStatus.CANCELLED);
      }

      const items = await tx.orderItem.findMany({
        where: { orderId: id },
        select: { productId: true, quantity: true },
        orderBy: { productId: 'asc' }, // mismo orden de bloqueo que create
      });
      for (const { productId, quantity } of items) {
        await tx.product.update({
          where: { id: productId },
          data: { stock: { increment: quantity } },
        });
      }

      return tx.order.findUniqueOrThrow({
        where: { id },
        select: adminOrderSelect,
      });
    });

    return toResponse(order);
  }

  /** Todas las órdenes (admin), de la más nueva a la más vieja. */
  async findAll({ page, limit, status, email }: FindAdminOrdersQueryDto) {
    const where: Prisma.OrderWhereInput = {
      ...(status && { status }),
      ...(email && { buyerEmail: { contains: email, mode: 'insensitive' } }),
    };

    const [orders, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        select: adminOrderSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders.map(toResponse),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Detalle de una orden (admin). */
  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      select: adminOrderSelect,
    });
    if (!order) {
      throw new NotFoundException(`No existe la orden con id ${id}`);
    }
    return toResponse(order);
  }

  /** Ids de órdenes PENDING creadas hace más de PENDING_ORDER_TTL_MINUTES, las más viejas primero. */
  async findExpiredPendingIds(now = new Date()): Promise<string[]> {
    const limit = new Date(now.getTime() - PENDING_ORDER_TTL_MINUTES * 60_000);
    const orders = await this.prisma.order.findMany({
      where: { status: OrderStatus.PENDING, createdAt: { lt: limit } },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
      take: EXPIRATION_BATCH_SIZE,
    });
    return orders.map((order) => order.id);
  }

  /** 404 si la orden no existe; 409 si su estado actual no permite el cambio. */
  private async throwInvalidTransition(
    tx: Prisma.TransactionClient,
    id: string,
    to: OrderStatus,
  ): Promise<never> {
    const current = await tx.order.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!current) {
      throw new NotFoundException(`No existe la orden con id ${id}`);
    }
    throw new ConflictException(
      current.status === to
        ? `La orden ya está en estado ${to}`
        : `No se puede pasar una orden de ${current.status} a ${to}`,
    );
  }

  /** Historial del usuario, de la orden más nueva a la más vieja. */
  async findByUser(userId: string, { page, limit }: PaginationQueryDto) {
    const where: Prisma.OrderWhereInput = { userId };

    const [orders, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        select: orderSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders.map(toResponse),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}

function toResponse<T extends Pick<OrderWithItems, 'total' | 'items'>>({
  total,
  items,
  ...order
}: T) {
  return {
    ...order,
    total: total.toNumber(),
    items: items.map(({ unitPrice, quantity, product }) => ({
      product,
      quantity,
      unitPrice: unitPrice.toNumber(),
      subtotal: unitPrice.mul(quantity).toNumber(),
    })),
  };
}
