import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '../../generated/prisma/enums';
import { Auth } from '../auth/decorators/auth.decorator';
import { CreateProductDto } from './dto/create-product.dto';
import { FindProductsQueryDto } from './dto/find-products-query.dto';
import {
  PaginatedProductsResponseDto,
  ProductResponseDto,
} from './dto/product-response.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar productos activos',
    description:
      'Paginado, con filtro opcional por slug de categoría y búsqueda por nombre.',
  })
  @ApiBadRequestResponse({ description: 'Parámetros de consulta inválidos' })
  findAll(
    @Query() query: FindProductsQueryDto,
  ): Promise<PaginatedProductsResponseDto> {
    return this.productsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener el detalle de un producto activo' })
  @ApiBadRequestResponse({ description: 'El id no es un UUID' })
  @ApiNotFoundResponse({ description: 'El producto no existe o está inactivo' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ProductResponseDto> {
    return this.productsService.findOne(id);
  }

  @Post()
  @Auth(Role.ADMIN)
  @ApiOperation({ summary: 'Crear un producto' })
  @ApiBadRequestResponse({
    description: 'Datos inválidos o categorías inexistentes',
  })
  @ApiConflictResponse({ description: 'Ya existe un producto con ese slug' })
  create(@Body() dto: CreateProductDto): Promise<ProductResponseDto> {
    return this.productsService.create(dto);
  }

  @Patch(':id')
  @Auth(Role.ADMIN)
  @ApiOperation({
    summary: 'Actualizar un producto',
    description:
      'Si se envía categoryIds, reemplaza las categorías actuales. Sirve también para reactivar un producto con isActive: true.',
  })
  @ApiBadRequestResponse({
    description: 'Datos inválidos o categorías inexistentes',
  })
  @ApiNotFoundResponse({ description: 'El producto no existe' })
  @ApiConflictResponse({ description: 'Ya existe un producto con ese slug' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.update(id, dto);
  }

  @Delete(':id')
  @Auth(Role.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Dar de baja un producto',
    description:
      'Baja lógica (isActive = false): el producto deja de aparecer en el catálogo, pero se conserva para el historial de órdenes.',
  })
  @ApiNoContentResponse({ description: 'Producto dado de baja' })
  @ApiNotFoundResponse({ description: 'El producto no existe' })
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.productsService.remove(id);
  }
}
