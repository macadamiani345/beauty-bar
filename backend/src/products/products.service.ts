import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { slugify } from '../common/utils/slugify';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { FindProductsQueryDto } from './dto/find-products-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';

const productInclude = {
  categories: {
    select: { category: { select: { id: true, name: true, slug: true } } },
    orderBy: { category: { name: 'asc' } },
  },
} satisfies Prisma.ProductInclude;

type ProductWithCategories = Prisma.ProductGetPayload<{
  include: typeof productInclude;
}>;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll({ page, limit, category, search }: FindProductsQueryDto) {
    const where: Prisma.ProductWhereInput = {
      isActive: true,
      ...(category && {
        categories: { some: { category: { slug: category } } },
      }),
      ...(search && { name: { contains: search, mode: 'insensitive' } }),
    };

    const [products, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: [{ createdAt: 'desc' }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data: products.map(toResponse),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, isActive: true },
      include: productInclude,
    });
    if (!product) {
      throw new NotFoundException(`No existe el producto con id ${id}`);
    }
    return toResponse(product);
  }

  async create({ categoryIds = [], ...dto }: CreateProductDto) {
    const slug = dto.slug ?? slugify(dto.name);
    if (!slug) {
      throw new BadRequestException(
        'No se pudo generar un slug a partir del nombre: enviá uno explícito',
      );
    }
    await this.assertCategoriesExist(categoryIds);

    const product = await this.prisma.product.create({
      data: {
        ...dto,
        slug,
        categories: {
          create: categoryIds.map((categoryId) => ({ categoryId })),
        },
      },
      include: productInclude,
    });
    return toResponse(product);
  }

  async update(id: string, { categoryIds, ...dto }: UpdateProductDto) {
    if (categoryIds) {
      await this.assertCategoriesExist(categoryIds);
    }

    const product = await this.prisma.product.update({
      where: { id },
      data: {
        ...dto,
        ...(categoryIds && {
          categories: {
            deleteMany: {},
            create: categoryIds.map((categoryId) => ({ categoryId })),
          },
        }),
      },
      include: productInclude,
    });
    return toResponse(product);
  }

  /** Baja lógica: los productos con órdenes no se pueden borrar físicamente. */
  async remove(id: string) {
    await this.prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
  }

  private async assertCategoriesExist(categoryIds: number[]) {
    if (categoryIds.length === 0) return;

    const found = await this.prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true },
    });
    const foundIds = new Set(found.map((c) => c.id));
    const missing = categoryIds.filter((id) => !foundIds.has(id));
    if (missing.length > 0) {
      throw new BadRequestException(
        `No existen las categorías con id: ${missing.join(', ')}`,
      );
    }
  }
}

function toResponse({ price, categories, ...product }: ProductWithCategories) {
  return {
    ...product,
    price: price.toNumber(),
    categories: categories.map(({ category }) => category),
  };
}
