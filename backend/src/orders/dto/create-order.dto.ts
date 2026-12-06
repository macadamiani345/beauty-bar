import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { NormalizeEmail } from '../../common/decorators/normalize-email.decorator';
import { Trim } from '../../common/decorators/trim.decorator';

export const MAX_ITEMS_PER_ORDER = 50;
export const MAX_QUANTITY_PER_ITEM = 99;

export class CreateOrderItemDto {
  /** @example "3f1c2a9e-8b7d-4c51-9a3e-2f6d1b0c7e45" */
  @IsUUID()
  productId: string;

  /** @example 2 */
  @Min(1)
  @Max(MAX_QUANTITY_PER_ITEM)
  @IsInt()
  quantity: number;
}

/**
 * Solo productos y cantidades: el precio y el total los calcula el backend.
 * Cualquier campo extra (como `price` o `total`) se rechaza con 400.
 */
export class CreateOrderDto {
  /**
   * Un ítem por producto, sin repetir.
   * (Los validadores se evalúan de abajo hacia arriba: primero el tipo.)
   */
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  @ArrayUnique((item: CreateOrderItemDto) => item?.productId, {
    message: 'Cada producto puede aparecer una sola vez en items',
  })
  @ArrayMaxSize(MAX_ITEMS_PER_ORDER)
  @ArrayMinSize(1, { message: 'La orden tiene que tener al menos un producto' })
  @IsArray()
  items: CreateOrderItemDto[];

  /** @example "Ana García" */
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  buyerName: string;

  /** @example "ana@example.com" */
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  buyerEmail: string;

  /**
   * Dígitos, espacios y guiones, con `+` opcional al principio.
   * @example "+54 11 5555-1234"
   */
  @IsOptional()
  @Trim()
  @IsString()
  @Matches(/^\+?[\d\s-]{6,20}$/, {
    message:
      'buyerPhone solo admite dígitos, espacios y guiones (entre 6 y 20), con + opcional al principio',
  })
  buyerPhone?: string;
}
