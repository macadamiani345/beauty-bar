import { useQuery } from '@tanstack/react-query';
import { getProduct } from '../api/products.ts';

export function useProduct(id: string) {
  return useQuery({
    queryKey: ['product', id],
    queryFn: ({ signal }) => getProduct(id, signal),
  });
}
