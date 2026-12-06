import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { Role } from '../generated/prisma/enums';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  PaginatedProductsResponseDto,
  ProductResponseDto,
} from '../src/products/dto/product-response.dto';
import { bearer, loginAs } from './utils/auth';
import { resetDatabase } from './utils/database';
import { seedCatalog } from './utils/fixtures';

/** Las fechas llegan como texto en el JSON. */
type ProductJson = Omit<ProductResponseDto, 'createdAt' | 'updatedAt'> & {
  createdAt: string;
  updatedAt: string;
};
type PaginatedProductsJson = Omit<PaginatedProductsResponseDto, 'data'> & {
  data: ProductJson[];
};
type ErrorJson = {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
};

const product = (res: Response) => res.body as ProductJson;
const page = (res: Response) => res.body as PaginatedProductsJson;
const error = (res: Response) => res.body as ErrorJson;
const names = (res: Response) => page(res).data.map((p) => p.name);

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

describe('Products (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let catalog: Awaited<ReturnType<typeof seedCatalog>>;
  let adminToken: string;

  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    catalog = await seedCatalog(prisma);
    adminToken = await loginAs(app, prisma, Role.ADMIN);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /products', () => {
    it('lista los productos activos, del más nuevo al más viejo', async () => {
      const res = await api().get('/products').expect(200);

      expect(names(res)).toEqual([
        'Base líquida mate',
        'Base en barra',
        'Rubor líquido rosa',
        'Rubor compacto durazno',
        'Corrector de ojeras',
      ]);
      expect(page(res).meta).toEqual({
        page: 1,
        limit: 12,
        total: 5,
        totalPages: 1,
      });
    });

    it('devuelve cada producto con price numérico y categorías aplanadas', async () => {
      const res = await api().get('/products?search=barra').expect(200);

      expect(page(res).data).toEqual([
        {
          id: catalog.products.baseBarra.id,
          name: 'Base en barra',
          slug: 'base-en-barra',
          description: null,
          brand: null,
          price: 21300,
          stock: 18,
          imageUrl: null,
          isActive: true,
          createdAt: '2026-01-04T12:00:00.000Z',
          updatedAt: expect.any(String) as unknown,
          categories: [
            { id: catalog.categories.bases.id, name: 'Bases', slug: 'bases' },
            {
              id: catalog.categories.correctores.id,
              name: 'Correctores',
              slug: 'correctores',
            },
          ],
        },
      ]);
    });

    it('pagina con page y limit', async () => {
      const res = await api().get('/products?page=2&limit=2').expect(200);

      expect(names(res)).toEqual([
        'Rubor líquido rosa',
        'Rubor compacto durazno',
      ]);
      expect(page(res).meta).toEqual({
        page: 2,
        limit: 2,
        total: 5,
        totalPages: 3,
      });
    });

    it('devuelve una página vacía si se pide una página de más', async () => {
      const res = await api().get('/products?page=4&limit=2').expect(200);

      expect(page(res).data).toEqual([]);
      expect(page(res).meta.total).toBe(5);
    });

    it('filtra por slug de categoría, sin incluir inactivos', async () => {
      const res = await api().get('/products?category=bases').expect(200);

      expect(names(res)).toEqual(['Base líquida mate', 'Base en barra']);
    });

    it('busca por nombre sin distinguir mayúsculas', async () => {
      const res = await api().get('/products?search=RUBOR').expect(200);

      expect(names(res)).toEqual([
        'Rubor líquido rosa',
        'Rubor compacto durazno',
      ]);
    });

    it('encuentra el texto en cualquier parte del nombre', async () => {
      const res = await api()
        .get(`/products?search=${encodeURIComponent('líquid')}`)
        .expect(200);

      expect(names(res)).toEqual(['Base líquida mate', 'Rubor líquido rosa']);
    });

    it('combina el filtro por categoría con la búsqueda', async () => {
      const res = await api()
        .get('/products?category=correctores&search=base')
        .expect(200);

      expect(names(res)).toEqual(['Base en barra']);
    });

    it('devuelve una lista vacía para una categoría que no existe', async () => {
      const res = await api().get('/products?category=no-existe').expect(200);

      expect(page(res)).toEqual({
        data: [],
        meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
      });
    });

    it.each([
      ['limit=51', 'limit must not be greater than 50'],
      ['page=0', 'page must not be less than 1'],
      ['page=abc', 'page must be an integer number'],
      ['category=No%20Valido', 'category debe ser un slug válido'],
      ['orden=precio', 'property orden should not exist'],
    ])('rechaza la consulta inválida ?%s', async (query, message) => {
      const res = await api().get(`/products?${query}`).expect(400);

      expect(error(res).message).toEqual([message]);
    });
  });

  describe('GET /products/:id', () => {
    it('devuelve el detalle con las categorías ordenadas por nombre', async () => {
      const res = await api()
        .get(`/products/${catalog.products.baseBarra.id}`)
        .expect(200);

      expect(product(res).name).toBe('Base en barra');
      expect(product(res).categories.map((c) => c.slug)).toEqual([
        'bases',
        'correctores',
      ]);
    });

    it('responde 404 para un producto inactivo', async () => {
      await api()
        .get(`/products/${catalog.products.baseDiscontinuada.id}`)
        .expect(404);
    });

    it('responde 404 con el formato de error unificado si no existe', async () => {
      const res = await api().get(`/products/${MISSING_ID}`).expect(404);

      expect(error(res)).toEqual({
        statusCode: 404,
        error: 'Not Found',
        message: `No existe el producto con id ${MISSING_ID}`,
        path: `/products/${MISSING_ID}`,
        timestamp: expect.any(String) as unknown,
      });
    });

    it('responde 400 si el id no es un UUID', async () => {
      await api().get('/products/123').expect(400);
    });
  });

  describe('POST /products', () => {
    it('crea un producto con slug autogenerado y valores por defecto', async () => {
      const res = await api()
        .post('/products')
        .set(bearer(adminToken))
        .send({
          name: '  Iluminador Líquido Dorado  ',
          price: 15999.5,
          categoryIds: [
            catalog.categories.rubores.id,
            catalog.categories.bases.id,
          ],
        })
        .expect(201);

      expect(product(res)).toMatchObject({
        name: 'Iluminador Líquido Dorado',
        slug: 'iluminador-liquido-dorado',
        price: 15999.5,
        stock: 0,
        isActive: true,
      });
      expect(product(res).categories.map((c) => c.slug)).toEqual([
        'bases',
        'rubores',
      ]);

      await api()
        .get(`/products/${product(res).id}`)
        .expect(200);
    });

    it('responde 409 si el slug ya existe', async () => {
      const res = await api()
        .post('/products')
        .set(bearer(adminToken))
        .send({ name: 'Otro rubor', slug: 'rubor-liquido-rosa', price: 100 })
        .expect(409);

      expect(error(res)).toMatchObject({
        statusCode: 409,
        error: 'Conflict',
        message: 'Ya existe un registro con ese valor en: slug',
      });
    });

    it('responde 400 y no crea nada si hay categorías inexistentes', async () => {
      const res = await api()
        .post('/products')
        .set(bearer(adminToken))
        .send({ name: 'Rubor nuevo', price: 100, categoryIds: [998, 999] })
        .expect(400);

      expect(error(res).message).toBe(
        'No existen las categorías con id: 998, 999',
      );
      expect(await prisma.product.count()).toBe(6);
    });

    it('responde 400 con un mensaje por cada campo inválido', async () => {
      const res = await api()
        .post('/products')
        .set(bearer(adminToken))
        .send({ name: 'X', price: 10.123, stock: -1, imageUrl: 'no-es-url' })
        .expect(400);

      expect(error(res).message).toEqual([
        'price must be a number conforming to the specified constraints',
        'stock must not be less than 0',
        'imageUrl must be a URL address',
      ]);
    });

    it('rechaza propiedades que el DTO no declara', async () => {
      const res = await api()
        .post('/products')
        .set(bearer(adminToken))
        .send({ name: 'X', price: 10, id: MISSING_ID })
        .expect(400);

      expect(error(res).message).toEqual(['property id should not exist']);
    });
  });

  describe('PATCH /products/:id', () => {
    it('actualiza campos y reemplaza las categorías si se envía categoryIds', async () => {
      const res = await api()
        .patch(`/products/${catalog.products.baseBarra.id}`)
        .set(bearer(adminToken))
        .send({ price: 22000, categoryIds: [catalog.categories.rubores.id] })
        .expect(200);

      expect(product(res).price).toBe(22000);
      expect(product(res).categories.map((c) => c.slug)).toEqual(['rubores']);
    });

    it('conserva las categorías si no se envía categoryIds', async () => {
      const res = await api()
        .patch(`/products/${catalog.products.baseBarra.id}`)
        .set(bearer(adminToken))
        .send({ stock: 3 })
        .expect(200);

      expect(product(res).stock).toBe(3);
      expect(product(res).categories.map((c) => c.slug)).toEqual([
        'bases',
        'correctores',
      ]);
    });

    it('reactiva un producto dado de baja', async () => {
      const { id } = catalog.products.baseDiscontinuada;

      await api()
        .patch(`/products/${id}`)
        .set(bearer(adminToken))
        .send({ isActive: true })
        .expect(200);
      await api().get(`/products/${id}`).expect(200);
    });

    it('responde 404 si el producto no existe', async () => {
      const res = await api()
        .patch(`/products/${MISSING_ID}`)
        .set(bearer(adminToken))
        .send({ stock: 1 })
        .expect(404);

      expect(error(res).message).toBe('No existe el registro solicitado');
    });

    it('responde 409 si el nuevo slug ya lo usa otro producto', async () => {
      await api()
        .patch(`/products/${catalog.products.baseBarra.id}`)
        .set(bearer(adminToken))
        .send({ slug: 'base-liquida-mate' })
        .expect(409);
    });
  });

  describe('DELETE /products/:id', () => {
    it('da de baja el producto sin borrarlo de la base', async () => {
      const { id } = catalog.products.ruborLiquido;

      await api().delete(`/products/${id}`).set(bearer(adminToken)).expect(204);

      await api().get(`/products/${id}`).expect(404);
      const list = await api().get('/products?search=rubor').expect(200);
      expect(names(list)).toEqual(['Rubor compacto durazno']);

      const stored = await prisma.product.findUnique({ where: { id } });
      expect(stored?.isActive).toBe(false);
    });

    it('responde 404 si el producto no existe', async () => {
      await api()
        .delete(`/products/${MISSING_ID}`)
        .set(bearer(adminToken))
        .expect(404);
    });
  });

  describe('autorización de las escrituras', () => {
    const write = (method: 'POST' | 'PATCH' | 'DELETE') => {
      const id = catalog.products.baseBarra.id;
      if (method === 'POST') {
        return api().post('/products').send({ name: 'Nuevo', price: 100 });
      }
      if (method === 'PATCH') {
        return api().patch(`/products/${id}`).send({ stock: 1 });
      }
      return api().delete(`/products/${id}`);
    };

    it.each(['POST', 'PATCH', 'DELETE'] as const)(
      '%s sin token responde 401',
      async (method) => {
        const res = await write(method).expect(401);

        expect(error(res).message).toBe('Falta el token de acceso');
      },
    );

    it.each(['POST', 'PATCH', 'DELETE'] as const)(
      '%s con token de customer responde 403 y no modifica nada',
      async (method) => {
        const customerToken = await loginAs(app, prisma, Role.CUSTOMER);

        const res = await write(method).set(bearer(customerToken)).expect(403);

        expect(error(res).message).toBe('No tenés permisos para esta acción');
        expect(await prisma.product.count()).toBe(6);
        const stored = await prisma.product.findUnique({
          where: { id: catalog.products.baseBarra.id },
        });
        expect(stored).toMatchObject({ stock: 18, isActive: true });
      },
    );

    it('las lecturas siguen siendo públicas', async () => {
      await api().get('/products').expect(200);
      await api().get(`/products/${catalog.products.baseBarra.id}`).expect(200);
    });
  });
});
