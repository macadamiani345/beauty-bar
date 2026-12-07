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

/** Último pedido creado en esta pestaña, para la página de resultado del pago. */
export interface LastOrder {
  id: string;
  total: number;
}

const LAST_ORDER_KEY = 'beautybar:ultimo-pedido';

export function saveLastOrder(order: LastOrder): void {
  try {
    sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
  } catch {
    // Sin sessionStorage la página de resultado usa solo los datos de la URL.
  }
}

export function loadLastOrder(): LastOrder | null {
  try {
    const value = JSON.parse(
      sessionStorage.getItem(LAST_ORDER_KEY) ?? 'null',
    ) as Partial<LastOrder> | null;
    return typeof value?.id === 'string' && typeof value.total === 'number'
      ? { id: value.id, total: value.total }
      : null;
  } catch {
    return null;
  }
}
