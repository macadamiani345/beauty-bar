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
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 12;

  /** Slug de la categoría (ej: rubores). */
  @IsOptional()
  @IsString()
  @Matches(SLUG_PATTERN, { message: 'category debe ser un slug válido' })
  category?: string;

  /** Texto a buscar dentro del nombre del producto. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  search?: string;
}
