import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';
import { FindProductsQueryDto } from './find-products-query.dto';

export class FindAdminProductsQueryDto extends FindProductsQueryDto {
  /** Sin este filtro, se listan activos e inactivos. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isActive?: boolean;

  /**
   * Solo productos con stock menor o igual a este valor (para reponer).
   * @example 5
   */
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @IsInt()
  maxStock?: number;
}
