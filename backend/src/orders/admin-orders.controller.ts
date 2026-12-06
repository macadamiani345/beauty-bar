import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '../../generated/prisma/enums';
import { Auth } from '../auth/decorators/auth.decorator';
import { FindAdminOrdersQueryDto } from './dto/find-admin-orders-query.dto';
import {
  AdminOrderResponseDto,
  PaginatedAdminOrdersResponseDto,
} from './dto/order-response.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrdersService } from './orders.service';

@ApiTags('admin')
@Auth(Role.ADMIN)
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar todas las órdenes',
    description:
      'Paginado, de la más nueva a la más vieja, con filtro opcional por estado y por email del comprador.',
  })
  @ApiBadRequestResponse({ description: 'Parámetros de consulta inválidos' })
  findAll(
    @Query() query: FindAdminOrdersQueryDto,
  ): Promise<PaginatedAdminOrdersResponseDto> {
    return this.ordersService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una orden' })
  @ApiBadRequestResponse({ description: 'El id no es un UUID' })
  @ApiNotFoundResponse({ description: 'La orden no existe' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AdminOrderResponseDto> {
    return this.ordersService.findOne(id);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Cambiar el estado de una orden',
    description:
      'PAID → SHIPPED → DELIVERED, o CANCELLED desde PENDING (devuelve el stock). PAID solo lo registra la confirmación del pago.',
  })
  @ApiBadRequestResponse({ description: 'Estado inválido' })
  @ApiNotFoundResponse({ description: 'La orden no existe' })
  @ApiConflictResponse({
    description: 'El estado actual de la orden no permite ese cambio',
  })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { status }: UpdateOrderStatusDto,
  ): Promise<AdminOrderResponseDto> {
    return this.ordersService.updateStatus(id, status);
  }
}
