import { apiGet } from './client.ts';
import type { Category } from './categories.ts';

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  categories: Category[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedProducts {
  data: Product[];
  meta: PaginationMeta;
}

export interface ProductFilters {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
}

export function getProducts(
  filters: ProductFilters,
  signal?: AbortSignal,
): Promise<PaginatedProducts> {
  return apiGet<PaginatedProducts>('/products', { ...filters }, signal);
}

export function getProduct(id: string, signal?: AbortSignal): Promise<Product> {
  return apiGet<Product>(
    `/products/${encodeURIComponent(id)}`,
    undefined,
    signal,
  );
}
