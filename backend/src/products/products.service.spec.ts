import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from './products.service';

const PRODUCT_ID = '3f1c2a9e-8b7d-4c51-9a3e-2f6d1b0c7e45';

/** Producto tal como lo devuelve Prisma (con la tabla intermedia anidada). */
function buildProduct(overrides: Record<string, unknown> = {}) {
  return {
    id: PRODUCT_ID,
    name: 'Rubor líquido rosa',
    slug: 'rubor-liquido-rosa',
    description: null,
    brand: 'Rare Beauty',
    price: new Prisma.Decimal('36500.50'),
    stock: 15,
    imageUrl: null,
    isActive: true,
    createdAt: new Date('2026-07-20T12:00:00Z'),
    updatedAt: new Date('2026-07-20T12:00:00Z'),
    categories: [
      { category: { id: 2, name: 'Bronzers', slug: 'bronzers' } },
      { category: { id: 4, name: 'Rubores', slug: 'rubores' } },
    ],
    ...overrides,
  };
}

function createPrismaMock() {
  return {
    product: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    category: {
      findMany: jest.fn(),
    },
    // Con una lista de consultas, $transaction las resuelve y devuelve sus resultados en orden.
    $transaction: jest.fn((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    ),
  };
}

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = moduleRef.get(ProductsService);
  });

  describe('findAll', () => {
    beforeEach(() => {
      prisma.product.findMany.mockResolvedValue([buildProduct()]);
      prisma.product.count.mockResolvedValue(25);
    });

    it('lista solo productos activos, desde la primera página', async () => {
      await service.findAll({ page: 1, limit: 12 });

      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { isActive: true },
          skip: 0,
          take: 12,
        }),
      );
      expect(prisma.product.count).toHaveBeenCalledWith({
        where: { isActive: true },
      });
    });

    it('calcula skip y take a partir de page y limit', async () => {
      await service.findAll({ page: 3, limit: 5 });

      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 5 }),
      );
    });

    it('devuelve los datos con la metadata de paginación', async () => {
      const result = await service.findAll({ page: 1, limit: 12 });

      expect(result.meta).toEqual({
        page: 1,
        limit: 12,
        total: 25,
        totalPages: 3,
      });
      expect(result.data).toHaveLength(1);
      expect(result.data[0].price).toBe(36500.5);
    });

    it('filtra por slug de categoría', async () => {
      await service.findAll({ page: 1, limit: 12, category: 'rubores' });

      const where = {
        isActive: true,
        categories: { some: { category: { slug: 'rubores' } } },
      };
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );
      expect(prisma.product.count).toHaveBeenCalledWith({ where });
    });

    it('busca por nombre sin distinguir mayúsculas', async () => {
      await service.findAll({ page: 1, limit: 12, search: 'base' });

      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            isActive: true,
            name: { contains: 'base', mode: 'insensitive' },
          },
        }),
      );
    });

    it('combina el filtro por categoría con la búsqueda', async () => {
      await service.findAll({
        page: 1,
        limit: 12,
        category: 'correctores',
        search: 'paleta',
      });

      expect(prisma.product.count).toHaveBeenCalledWith({
        where: {
          isActive: true,
          categories: { some: { category: { slug: 'correctores' } } },
          name: { contains: 'paleta', mode: 'insensitive' },
        },
      });
    });

    it('ignora una búsqueda vacía', async () => {
      await service.findAll({ page: 1, limit: 12, search: '' });

      expect(prisma.product.count).toHaveBeenCalledWith({
        where: { isActive: true },
      });
    });

    it('devuelve una lista vacía con totalPages 0 si no hay resultados', async () => {
      prisma.product.findMany.mockResolvedValue([]);
      prisma.product.count.mockResolvedValue(0);

      const result = await service.findAll({ page: 1, limit: 12 });

      expect(result).toEqual({
        data: [],
        meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
      });
    });
  });

  describe('findAllForAdmin', () => {
    beforeEach(() => {
      prisma.product.findMany.mockResolvedValue([buildProduct()]);
      prisma.product.count.mockResolvedValue(1);
    });

    it('sin filtros incluye activos e inactivos', async () => {
      await service.findAllForAdmin({ page: 1, limit: 12 });

      expect(prisma.product.count).toHaveBeenCalledWith({ where: {} });
    });

    it('filtra por estado, stock bajo, categoría y nombre', async () => {
      await service.findAllForAdmin({
        page: 1,
        limit: 12,
        isActive: false,
        maxStock: 0,
        category: 'rubores',
        search: 'rubor',
      });

      expect(prisma.product.count).toHaveBeenCalledWith({
        where: {
          isActive: false,
          stock: { lte: 0 },
          categories: { some: { category: { slug: 'rubores' } } },
          name: { contains: 'rubor', mode: 'insensitive' },
        },
      });
    });
  });

  describe('adjustStock', () => {
    beforeEach(() => {
      prisma.product.updateMany.mockResolvedValue({ count: 1 });
      prisma.product.findUniqueOrThrow.mockResolvedValue(
        buildProduct({ stock: 25 }),
      );
    });

    it('suma stock de forma atómica, sin condición', async () => {
      const result = await service.adjustStock(PRODUCT_ID, 10);

      expect(prisma.product.updateMany).toHaveBeenCalledWith({
        where: { id: PRODUCT_ID },
        data: { stock: { increment: 10 } },
      });
      expect(result.stock).toBe(25);
    });

    it('resta solo si alcanza el stock', async () => {
      await service.adjustStock(PRODUCT_ID, -3);

      expect(prisma.product.updateMany).toHaveBeenCalledWith({
        where: { id: PRODUCT_ID, stock: { gte: 3 } },
        data: { stock: { increment: -3 } },
      });
    });

    it('responde 409 si el stock quedaría negativo', async () => {
      prisma.product.updateMany.mockResolvedValue({ count: 0 });
      prisma.product.findUnique.mockResolvedValue({ stock: 2 });

      await expect(service.adjustStock(PRODUCT_ID, -3)).rejects.toThrow(
        new ConflictException(
          'No se pueden restar 3 unidades: el stock actual es 2',
        ),
      );
    });

    it('responde 404 si el producto no existe', async () => {
      prisma.product.updateMany.mockResolvedValue({ count: 0 });
      prisma.product.findUnique.mockResolvedValue(null);

      await expect(service.adjustStock(PRODUCT_ID, 5)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findOne', () => {
    it('devuelve el producto con price como número y las categorías aplanadas', async () => {
      prisma.product.findFirst.mockResolvedValue(buildProduct());

      const result = await service.findOne(PRODUCT_ID);

      expect(result).toEqual({
        id: PRODUCT_ID,
        name: 'Rubor líquido rosa',
        slug: 'rubor-liquido-rosa',
        description: null,
        brand: 'Rare Beauty',
        price: 36500.5,
        stock: 15,
        imageUrl: null,
        isActive: true,
        createdAt: new Date('2026-07-20T12:00:00Z'),
        updatedAt: new Date('2026-07-20T12:00:00Z'),
        categories: [
          { id: 2, name: 'Bronzers', slug: 'bronzers' },
          { id: 4, name: 'Rubores', slug: 'rubores' },
        ],
      });
    });

    it('solo busca entre los productos activos', async () => {
      prisma.product.findFirst.mockResolvedValue(buildProduct());

      await service.findOne(PRODUCT_ID);

      expect(prisma.product.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: PRODUCT_ID, isActive: true } }),
      );
    });

    it('lanza NotFoundException si el producto no existe o está inactivo', async () => {
      prisma.product.findFirst.mockResolvedValue(null);

      await expect(service.findOne(PRODUCT_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    beforeEach(() => {
      prisma.product.create.mockResolvedValue(buildProduct());
    });

    it('genera el slug a partir del nombre si no se envía', async () => {
      prisma.category.findMany.mockResolvedValue([{ id: 2 }, { id: 4 }]);

      await service.create({
        name: 'Iluminador Líquido Dorado',
        price: 15999.5,
        categoryIds: [2, 4],
      });

      expect(prisma.product.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            name: 'Iluminador Líquido Dorado',
            price: 15999.5,
            slug: 'iluminador-liquido-dorado',
            categories: { create: [{ categoryId: 2 }, { categoryId: 4 }] },
          },
        }),
      );
    });

    it('respeta el slug enviado', async () => {
      await service.create({
        name: 'Iluminador Líquido Dorado',
        slug: 'iluminador-dorado',
        price: 15999.5,
      });

      expect(prisma.product.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            slug: 'iluminador-dorado',
          }) as unknown,
        }),
      );
    });

    it('crea el producto sin categorías ni consultar la tabla de categorías', async () => {
      await service.create({ name: 'Sombra en barra', price: 9200 });

      expect(prisma.category.findMany).not.toHaveBeenCalled();
      expect(prisma.product.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            categories: { create: [] },
          }) as unknown,
        }),
      );
    });

    it('rechaza un nombre del que no se puede generar un slug', async () => {
      await expect(
        service.create({ name: '¡¿?!', price: 100 }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.product.create).not.toHaveBeenCalled();
    });

    it('rechaza categorías inexistentes indicando cuáles faltan', async () => {
      prisma.category.findMany.mockResolvedValue([{ id: 2 }]);

      await expect(
        service.create({ name: 'Rubor', price: 100, categoryIds: [2, 98, 99] }),
      ).rejects.toThrow('No existen las categorías con id: 98, 99');
      expect(prisma.product.create).not.toHaveBeenCalled();
    });

    it('devuelve el producto creado en el formato de respuesta', async () => {
      const result = await service.create({ name: 'Rubor', price: 36500.5 });

      expect(result.price).toBe(36500.5);
      expect(result.categories).toEqual([
        { id: 2, name: 'Bronzers', slug: 'bronzers' },
        { id: 4, name: 'Rubores', slug: 'rubores' },
      ]);
    });
  });

  describe('update', () => {
    beforeEach(() => {
      prisma.product.update.mockResolvedValue(buildProduct());
    });

    it('reemplaza las categorías si se envía categoryIds', async () => {
      prisma.category.findMany.mockResolvedValue([{ id: 3 }]);

      await service.update(PRODUCT_ID, { price: 17000, categoryIds: [3] });

      expect(prisma.product.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: PRODUCT_ID },
          data: {
            price: 17000,
            categories: { deleteMany: {}, create: [{ categoryId: 3 }] },
          },
        }),
      );
    });

    it('conserva las categorías si no se envía categoryIds', async () => {
      await service.update(PRODUCT_ID, { stock: 3 });

      expect(prisma.category.findMany).not.toHaveBeenCalled();
      expect(prisma.product.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { stock: 3 } }),
      );
    });

    it('rechaza categorías inexistentes sin actualizar el producto', async () => {
      prisma.category.findMany.mockResolvedValue([]);

      await expect(
        service.update(PRODUCT_ID, { categoryIds: [99] }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.product.update).not.toHaveBeenCalled();
    });

    it('deja pasar el error de Prisma para que lo traduzca el filtro global', async () => {
      const notFound = new Prisma.PrismaClientKnownRequestError(
        'Record to update not found.',
        { code: 'P2025', clientVersion: 'test' },
      );
      prisma.product.update.mockRejectedValue(notFound);

      await expect(service.update(PRODUCT_ID, { stock: 1 })).rejects.toBe(
        notFound,
      );
    });
  });

  describe('remove', () => {
    it('hace una baja lógica marcando el producto como inactivo', async () => {
      prisma.product.update.mockResolvedValue(
        buildProduct({ isActive: false }),
      );

      await expect(service.remove(PRODUCT_ID)).resolves.toBeUndefined();
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: PRODUCT_ID },
        data: { isActive: false },
      });
    });
  });
});
