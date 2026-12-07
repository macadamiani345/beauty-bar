import { useQuery } from '@tanstack/react-query';
import type { OrderStatus, PaginatedOrders } from '../api/orders.ts';
import { useAuth } from '../auth/useAuth.ts';

const INTERVALO_MS = 3000;
const MAX_CONSULTAS = 20; // ~1 minuto

/**
 * Estado real de un pedido según el backend (lo actualiza el webhook de
 * Mercado Pago). Solo con sesión: el backend no expone pedidos de invitados.
 * Mientras siga pendiente se vuelve a consultar cada 3 segundos, hasta 1 minuto.
 */
export function useOrderStatus(orderId: string | null) {
  const { usuario, fetchConSesion } = useAuth();

  return useQuery({
    queryKey: ['orders', 'status', usuario?.id, orderId],
    queryFn: async ({ signal }): Promise<OrderStatus | null> => {
      // El pedido recién creado es de los más nuevos: está en la primera página.
      const { data } = await fetchConSesion<PaginatedOrders>('/orders/me', {
        params: { page: 1, limit: 10 },
        signal,
      });
      return data.find((order) => order.id === orderId)?.status ?? null;
    },
    enabled: usuario !== null && orderId !== null,
    refetchInterval: (query) =>
      query.state.data === 'PENDING' &&
      query.state.dataUpdateCount < MAX_CONSULTAS
        ? INTERVALO_MS
        : false,
  });
}
