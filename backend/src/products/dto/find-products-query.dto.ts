import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator';
import { SLUG_PATTERN } from '../../common/utils/slugify';

export class FindProductsQueryDto {
  /** Número de página, empieza en 1. */
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  /** Productos por página (máximo 50). */
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 12;

  /**
   * Slug de la categoría.
   * @example "rubores"
   */
  @IsOptional()
  @IsString()
  @Matches(SLUG_PATTERN, { message: 'category debe ser un slug válido' })
  category?: string;

  /**
   * Texto a buscar dentro del nombre (no distingue mayúsculas).
   * @example "base"
   */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  search?: string;
}
