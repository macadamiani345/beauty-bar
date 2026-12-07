import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { PaginatedOrders } from '../api/orders.ts';
import { useAuth } from '../auth/useAuth.ts';

export const MY_ORDERS_PAGE_SIZE = 5;

/** Historial de pedidos del usuario con sesión, de la más nueva a la más vieja. */
export function useMyOrders(page: number) {
  const { usuario, fetchConSesion } = useAuth();

  return useQuery({
    // El id del usuario en la clave: cada cuenta tiene su propia caché.
    queryKey: ['orders', 'me', usuario?.id, page],
    queryFn: ({ signal }) =>
      fetchConSesion<PaginatedOrders>('/orders/me', {
        params: { page, limit: MY_ORDERS_PAGE_SIZE },
        signal,
      }),
    enabled: usuario !== null,
    placeholderData: keepPreviousData,
  });
}
