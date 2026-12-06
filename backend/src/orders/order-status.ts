import { OrderStatus } from '../../generated/prisma/enums';

/**
 * Cambios de estado permitidos. Es la única fuente de verdad del flujo de una orden:
 *   PENDING → PAID → SHIPPED → DELIVERED
 *   PENDING → CANCELLED (devuelve el stock)
 * DELIVERED y CANCELLED son finales.
 *
 * Única excepción, fuera de este mapa: si una orden vencida (CANCELLED) se paga
 * igual y todavía hay stock, OrderPaymentsService la reactiva a PAID.
 */
export const ORDER_STATUS_TRANSITIONS: Readonly<
  Record<OrderStatus, readonly OrderStatus[]>
> = {
  [OrderStatus.PENDING]: [OrderStatus.PAID, OrderStatus.CANCELLED],
  [OrderStatus.PAID]: [OrderStatus.SHIPPED],
  [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_STATUS_TRANSITIONS[from].includes(to);
}

/** Estados desde los que se puede llegar a `to`. */
export function previousStatuses(to: OrderStatus): OrderStatus[] {
  return (Object.keys(ORDER_STATUS_TRANSITIONS) as OrderStatus[]).filter(
    (from) => canTransition(from, to),
  );
}
