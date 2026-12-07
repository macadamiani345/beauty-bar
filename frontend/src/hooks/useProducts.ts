import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getProducts, type ProductFilters } from '../api/products.ts';

export function useProducts(filters: ProductFilters) {
  return useQuery({
    queryKey: ['products', filters],
    queryFn: ({ signal }) => getProducts(filters, signal),
    // Al cambiar de página se sigue mostrando la anterior hasta que llega la
    // nueva, en lugar de vaciar la grilla.
    placeholderData: keepPreviousData,
  });
}
