import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  AdminOrder,
  AdminOrderFilters,
  AdminProductFilters,
  PaginatedAdminOrders,
  PaginatedProducts,
  Product,
  UpdateProductData,
} from '../api/admin.ts';
import type { OrderStatus } from '../api/orders.ts';
import { useAuth } from '../auth/useAuth.ts';

function useEsAdmin() {
  const { usuario } = useAuth();
  return usuario?.role === 'ADMIN' ? usuario.id : null;
}

/** Productos para el panel admin, incluidos los inactivos. */
export function useAdminProducts(filters: AdminProductFilters) {
  const { fetchConSesion } = useAuth();
  const adminId = useEsAdmin();

  return useQuery({
    queryKey: ['admin', adminId, 'products', filters],
    queryFn: ({ signal }) =>
      fetchConSesion<PaginatedProducts>('/admin/products', {
        params: { ...filters },
        signal,
      }),
    enabled: adminId !== null,
    placeholderData: keepPreviousData,
  });
}

/** Todas las órdenes de la tienda, de la más nueva a la más vieja. */
export function useAdminOrders(filters: AdminOrderFilters) {
  const { fetchConSesion } = useAuth();
  const adminId = useEsAdmin();

  return useQuery({
    queryKey: ['admin', adminId, 'orders', filters],
    queryFn: ({ signal }) =>
      fetchConSesion<PaginatedAdminOrders>('/admin/orders', {
        params: { ...filters },
        signal,
      }),
    enabled: adminId !== null,
    placeholderData: keepPreviousData,
  });
}

/**
 * Después de cambiar un producto o el stock se recargan las listas del admin
 * y el catálogo público, para que la tienda muestre los datos nuevos.
 */
function useInvalidarCatalogo() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin'] }),
      queryClient.invalidateQueries({ queryKey: ['products'] }),
      queryClient.invalidateQueries({ queryKey: ['product'] }),
    ]);
}

export function useUpdateProduct() {
  const { fetchConSesion } = useAuth();
  const invalidar = useInvalidarCatalogo();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProductData }) =>
      fetchConSesion<Product>(`/products/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: data,
      }),
    onSuccess: invalidar,
  });
}

/**
 * Suma o resta unidades. El backend lo hace de forma atómica, así que no pisa
 * las compras que se hagan al mismo tiempo (por eso se manda la diferencia y
 * no el stock final).
 */
export function useAdjustStock() {
  const { fetchConSesion } = useAuth();
  const invalidar = useInvalidarCatalogo();

  return useMutation({
    mutationFn: ({ id, delta }: { id: string; delta: number }) =>
      fetchConSesion<Product>(
        `/admin/products/${encodeURIComponent(id)}/stock`,
        { method: 'PATCH', body: { delta } },
      ),
    onSuccess: invalidar,
  });
}

export function useUpdateOrderStatus() {
  const { fetchConSesion } = useAuth();
  const invalidar = useInvalidarCatalogo();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      fetchConSesion<AdminOrder>(
        `/admin/orders/${encodeURIComponent(id)}/status`,
        { method: 'PATCH', body: { status } },
      ),
    // Cancelar devuelve el stock: también cambia el catálogo.
    onSuccess: () =>
      Promise.all([
        invalidar(),
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
      ]),
  });
}
