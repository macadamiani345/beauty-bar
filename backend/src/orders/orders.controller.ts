import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { OptionalAuth } from '../auth/decorators/optional-auth.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import {
  OrderResponseDto,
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
      'Valida el stock, calcula el total con los precios actuales y descuenta el stock en una transacción. ' +
      'Sin token, la compra queda como invitado; con token, se asocia al usuario.',
  })
  @ApiBadRequestResponse({
    description:
      'Body inválido (incluye enviar precios o totales), o productos inexistentes o inactivos',
  })
  @ApiConflictResponse({ description: 'No hay stock suficiente' })
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user: AuthenticatedUser | null,
  ): Promise<OrderResponseDto> {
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
