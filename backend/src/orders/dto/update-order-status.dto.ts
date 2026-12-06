import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { OrderStatus } from '../../../generated/prisma/enums';

/** PAID no está: solo lo registra la confirmación del pago. */
export const ADMIN_ORDER_STATUSES = [
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
  OrderStatus.CANCELLED,
] as const;

export class UpdateOrderStatusDto {
  @ApiProperty({
    enum: ADMIN_ORDER_STATUSES,
    description:
      'PAID → SHIPPED → DELIVERED; CANCELLED solo desde PENDING (devuelve el stock).',
  })
  @IsIn(ADMIN_ORDER_STATUSES, {
    message: `status debe ser uno de: ${ADMIN_ORDER_STATUSES.join(', ')}`,
  })
  status: (typeof ADMIN_ORDER_STATUSES)[number];
}
