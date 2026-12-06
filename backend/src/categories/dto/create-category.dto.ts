import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator';
import { SLUG_PATTERN } from '../../common/utils/slugify';

export class CreateCategoryDto {
  /** @example "Rubores" */
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  /**
   * Si no se envía, se genera a partir del nombre.
   * @example "rubores"
   */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  @Matches(SLUG_PATTERN, {
    message:
      'slug solo admite minúsculas, números y guiones (ej: rubores-en-crema)',
  })
  slug?: string;
}
