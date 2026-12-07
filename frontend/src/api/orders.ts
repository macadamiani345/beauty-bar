import type { PaginationMeta } from './products.ts';

export type OrderStatus =
  'PENDING' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface OrderItem {
  product: {
    id: string;
    name: string;
    slug: string;
    imageUrl: string | null;
  };
  quantity: number;
  /** Precio unitario al momento de la compra. */
  unitPrice: number;
  subtotal: number;
}

export interface Order {
  id: string;
  status: OrderStatus;
  /** Calculado por el backend con los precios de la base. */
  total: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string | null;
  createdAt: string;
  items: OrderItem[];
}

export interface PaginatedOrders {
  data: Order[];
  meta: PaginationMeta;
}

/** Solo productos y cantidades: el backend rechaza precios o totales. */
export interface CreateOrderData {
  items: { productId: string; quantity: number }[];
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string;
}

/** Respuesta de POST /orders: la orden y la página de pago de Mercado Pago. */
export interface CreatedOrder extends Order {
  paymentUrl: string;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pendiente de pago',
  PAID: 'Pagado',
  SHIPPED: 'Enviado',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};
