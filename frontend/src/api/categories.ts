import { apiGet } from './client.ts';

export interface Category {
  id: number;
  name: string;
  slug: string;
}

export function getCategories(signal?: AbortSignal): Promise<Category[]> {
  return apiGet<Category[]>('/categories', undefined, signal);
}
