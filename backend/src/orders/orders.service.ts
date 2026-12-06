import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';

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

type OrderWithItems = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Crea la orden y descuenta el stock en una sola transacción: si algún
   * producto no está disponible o no alcanza el stock, no se guarda nada.
   * Los precios salen siempre de la base, nunca del cliente.
   */
  async create(dto: CreateOrderDto, userId?: string) {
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

function toResponse({ total, items, ...order }: OrderWithItems) {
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
