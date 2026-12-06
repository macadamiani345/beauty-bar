import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { Trim } from '../../common/decorators/trim.decorator';
import { SLUG_PATTERN } from '../../common/utils/slugify';

export class FindProductsQueryDto extends PaginationQueryDto {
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
