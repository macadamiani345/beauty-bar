import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator';
import { SLUG_PATTERN } from '../../common/utils/slugify';

export class CreateProductDto {
  /** @example "Rubor líquido rosa" */
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  /**
   * Si no se envía, se genera a partir del nombre.
   * @example "rubor-liquido-rosa"
   */
  @IsOptional()
  @IsString()
  @MaxLength(140)
  @Matches(SLUG_PATTERN, {
    message:
      'slug solo admite minúsculas, números y guiones (ej: base-liquida-mate)',
  })
  slug?: string;

  /** @example "Rare Beauty" */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  brand?: string;

  /** @example "Rubor líquido de alta pigmentación." */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  description?: string;

  /**
   * Precio en pesos, con hasta 2 decimales.
   * @example 36500
   */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(99_999_999.99)
  price: number;

  /**
   * Por defecto, 0.
   * @example 15
   */
  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  /** @example "https://example.com/rubor-liquido-rosa.jpg" */
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  imageUrl?: string;

  /** Por defecto, true. Los productos inactivos no aparecen en el catálogo. */
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  /**
   * Ids de las categorías. En un PATCH, si se envía, reemplaza las actuales.
   * @example [4]
   */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @IsPositive({ each: true })
  categoryIds?: number[];
}
