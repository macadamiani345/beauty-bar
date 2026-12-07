import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../api/client.ts';
import type { CreateOrderData, CreatedOrder } from '../api/orders.ts';
import { useAuth } from '../auth/useAuth.ts';

/**
 * Crea la orden. Con sesión se manda el token (la orden queda en el historial);
 * sin sesión, la compra es como invitado.
 */
export function useCreateOrder() {
  const { usuario, fetchConSesion } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateOrderData) =>
      usuario
        ? fetchConSesion<CreatedOrder>('/orders', {
            method: 'POST',
            body: data,
          })
        : apiRequest<CreatedOrder>('/orders', { method: 'POST', body: data }),
    // El historial cambió: se vuelve a pedir la próxima vez que se muestre.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['orders'] }),
  });
}
