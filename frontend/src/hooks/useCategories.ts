import { useQuery } from '@tanstack/react-query';
import { getCategories } from '../api/categories.ts';

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => getCategories(signal),
    // Las categorías casi no cambian: no hace falta volver a pedirlas seguido.
    staleTime: 10 * 60 * 1000,
  });
}
