import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Query de paginación compartida por los listados. */
export class PaginationQueryDto {
  /** Número de página, empieza en 1. */
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @IsInt()
  page: number = 1;

  /** Elementos por página (máximo 50). */
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(50)
  @IsInt()
  limit: number = 12;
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
