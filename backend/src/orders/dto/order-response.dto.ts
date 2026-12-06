import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus } from '../../../generated/prisma/enums';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';

export class OrderItemProductDto {
  /** @example "3f1c2a9e-8b7d-4c51-9a3e-2f6d1b0c7e45" */
  id: string;

  /** @example "Rubor líquido rosa" */
  name: string;

  /** @example "rubor-liquido-rosa" */
  slug: string;

  /** @example "https://example.com/rubor-liquido-rosa.jpg" */
  imageUrl: string | null;
}

export class OrderItemResponseDto {
  product: OrderItemProductDto;

  /** @example 2 */
  quantity: number;

  /**
   * Precio unitario al momento de la compra, aunque el producto cambie después.
   * @example 36500
   */
  unitPrice: number;

  /**
   * unitPrice × quantity.
   * @example 73000
   */
  subtotal: number;
}

export class OrderResponseDto {
  /** @example "c4a1e7d2-5b3f-4e8a-9c6d-1f2e3a4b5c6d" */
  id: string;

  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status: OrderStatus;

  /**
   * Suma de los subtotales, calculada en el backend.
   * @example 73000
   */
  total: number;

  /** @example "Ana García" */
  buyerName: string;

  /** @example "ana@example.com" */
  buyerEmail: string;

  /** @example "+54 11 5555-1234" */
  buyerPhone: string | null;

  createdAt: Date;

  items: OrderItemResponseDto[];
}

/** Respuesta de POST /orders: la orden y adónde redirigir para pagar. */
export class CreatedOrderResponseDto extends OrderResponseDto {
  /**
   * Página de pago de Mercado Pago. Vence junto con la orden (30 minutos).
   * @example "https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=123-abc"
   */
  paymentUrl: string;
}

export class PaginatedOrdersResponseDto {
  data: OrderResponseDto[];

  meta: PaginationMetaDto;
}

/** Vista de admin: suma el usuario y los datos del pago. */
export class AdminOrderResponseDto extends OrderResponseDto {
  /**
   * null si fue una compra como invitado.
   * @example "8b2f6a3e-1c4d-4e5f-9a7b-0c1d2e3f4a5b"
   */
  userId: string | null;

  /** Id del pago en Mercado Pago. */
  paymentId: string | null;

  /**
   * Último estado informado por Mercado Pago.
   * @example "approved"
   */
  paymentStatus: string | null;

  updatedAt: Date;
}

export class PaginatedAdminOrdersResponseDto {
  data: AdminOrderResponseDto[];

  meta: PaginationMetaDto;
}
