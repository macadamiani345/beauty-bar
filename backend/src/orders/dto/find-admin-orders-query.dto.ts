import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { OrderStatus } from '../../../generated/prisma/enums';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { Trim } from '../../common/decorators/trim.decorator';

export class FindAdminOrdersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus, enumName: 'OrderStatus' })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  /**
   * Parte del email del comprador (no distingue mayúsculas).
   * @example "ana@"
   */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(254)
  email?: string;
}
