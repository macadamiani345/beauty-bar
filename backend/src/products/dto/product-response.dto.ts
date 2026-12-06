import { CategoryResponseDto } from '../../categories/dto/category-response.dto';

export class ProductResponseDto {
  /** @example "3f1c2a9e-8b7d-4c51-9a3e-2f6d1b0c7e45" */
  id: string;

  /** @example "Rubor líquido rosa" */
  name: string;

  /** @example "rubor-liquido-rosa" */
  slug: string;

  /** @example "Rubor líquido de alta pigmentación." */
  description: string | null;

  /** @example "Rare Beauty" */
  brand: string | null;

  /**
   * Precio en pesos, con hasta 2 decimales.
   * @example 36500
   */
  price: number;

  /** @example 15 */
  stock: number;

  /** @example "https://example.com/rubor-liquido-rosa.jpg" */
  imageUrl: string | null;

  /** @example true */
  isActive: boolean;

  createdAt: Date;

  updatedAt: Date;

  categories: CategoryResponseDto[];
}

export class PaginationMetaDto {
  /** @example 1 */
  page: number;

  /** @example 12 */
  limit: number;

  /** @example 20 */
  total: number;

  /** @example 2 */
  totalPages: number;
}

export class PaginatedProductsResponseDto {
  data: ProductResponseDto[];

  meta: PaginationMetaDto;
}
