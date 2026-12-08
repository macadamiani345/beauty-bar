import type { Order, OrderStatus } from './orders.ts';
import type { PaginatedProducts, PaginationMeta, Product } from './products.ts';

/** Filtros de GET /admin/products: incluye inactivos y stock bajo. */
export interface AdminProductFilters {
  page: number;
  limit: number;
  search?: string;
  category?: string;
  /** Sin valor, se listan activos e inactivos. */
  isActive?: 'true' | 'false';
  /** Solo productos con stock menor o igual (para reponer). */
  maxStock?: number;
}

export type { PaginatedProducts, Product };

/** Campos que se editan desde la tabla de productos (PATCH /products/:id). */
export interface UpdateProductData {
  name?: string;
  brand?: string;
  price?: number;
  isActive?: boolean;
}

/** Orden vista por el admin: suma los datos del pago. */
export interface AdminOrder extends Order {
  userId: string | null;
  paymentId: string | null;
  paymentStatus: string | null;
  updatedAt: string;
}

export interface PaginatedAdminOrders {
  data: AdminOrder[];
  meta: PaginationMeta;
}

export interface AdminOrderFilters {
  page: number;
  limit: number;
  status?: OrderStatus;
  email?: string;
}

/**
 * Cambios de estado que puede hacer el admin, iguales a los del backend
 * (src/orders/order-status.ts). PAID no está: lo registra solo el pago.
 */
export const ADMIN_NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CANCELLED'],
  PAID: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

/** Texto del botón para pasar a cada estado. */
export const STATUS_ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  SHIPPED: 'Marcar como enviado',
  DELIVERED: 'Marcar como entregado',
  CANCELLED: 'Cancelar pedido',
};
