import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { OptionalAuth } from '../auth/decorators/optional-auth.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import {
  CreatedOrderResponseDto,
  PaginatedOrdersResponseDto,
} from './dto/order-response.dto';
import { OrdersService } from './orders.service';

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @OptionalAuth()
  @ApiOperation({
    summary: 'Crear una orden desde el carrito',
    description:
      'Valida el stock, calcula el total con los precios actuales, descuenta el stock en una transacción y devuelve la URL de pago de Mercado Pago (paymentUrl). ' +
      'Sin token, la compra queda como invitado; con token, se asocia al usuario.',
  })
  @ApiBadRequestResponse({
    description:
      'Body inválido (incluye enviar precios o totales), o productos inexistentes o inactivos',
  })
  @ApiConflictResponse({ description: 'No hay stock suficiente' })
  @ApiServiceUnavailableResponse({
    description:
      'No se pudo crear el pago en Mercado Pago (la orden se cancela y el stock se libera)',
  })
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user: AuthenticatedUser | null,
  ): Promise<CreatedOrderResponseDto> {
    return this.ordersService.create(dto, user?.id);
  }

  @Get('me')
  @Auth()
  @ApiOperation({
    summary: 'Historial de órdenes del usuario autenticado',
    description: 'Paginado, de la más nueva a la más vieja.',
  })
  @ApiBadRequestResponse({ description: 'Parámetros de consulta inválidos' })
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedOrdersResponseDto> {
    return this.ordersService.findByUser(user.id, query);
  }
}
