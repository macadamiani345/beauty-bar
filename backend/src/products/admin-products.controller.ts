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
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { FindAdminProductsQueryDto } from './dto/find-admin-products-query.dto';
import {
  PaginatedProductsResponseDto,
  ProductResponseDto,
} from './dto/product-response.dto';
import { ProductsService } from './products.service';

@ApiTags('admin')
@Auth(Role.ADMIN)
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar productos (admin)',
    description:
      'Incluye los inactivos. Filtros opcionales: isActive, maxStock (stock bajo), categoría y búsqueda por nombre.',
  })
  @ApiBadRequestResponse({ description: 'Parámetros de consulta inválidos' })
  findAll(
    @Query() query: FindAdminProductsQueryDto,
  ): Promise<PaginatedProductsResponseDto> {
    return this.productsService.findAllForAdmin(query);
  }

  @Patch(':id/stock')
  @ApiOperation({
    summary: 'Ajustar el stock de un producto',
    description:
      'Suma o resta unidades de forma atómica, sin pisar las compras que se hacen al mismo tiempo.',
  })
  @ApiBadRequestResponse({ description: 'delta inválido' })
  @ApiNotFoundResponse({ description: 'El producto no existe' })
  @ApiConflictResponse({ description: 'El stock quedaría negativo' })
  adjustStock(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { delta }: AdjustStockDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.adjustStock(id, delta);
  }
}
