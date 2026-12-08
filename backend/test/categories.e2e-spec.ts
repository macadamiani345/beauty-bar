import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { Role } from '../generated/prisma/enums';
import { AppModule } from '../src/app.module';
import { CategoryResponseDto } from '../src/categories/dto/category-response.dto';
import { PrismaService } from '../src/prisma/prisma.service';
import { bearer, loginAs } from './utils/auth';
import { resetDatabase } from './utils/database';
import { seedCatalog } from './utils/fixtures';

type ErrorJson = { statusCode: number; message: string | string[] };

const category = (res: Response) => res.body as CategoryResponseDto;
const categories = (res: Response) => res.body as CategoryResponseDto[];
const error = (res: Response) => res.body as ErrorJson;

describe('Categories (e2e)', () => {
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

  describe('lecturas públicas', () => {
    it('lista todas las categorías ordenadas por nombre', async () => {
      const res = await api().get('/categories').expect(200);

      expect(categories(res).map((c) => c.slug)).toEqual([
        'bases',
        'correctores',
        'rubores',
      ]);
    });

    it('devuelve una categoría por id', async () => {
      const res = await api()
        .get(`/categories/${catalog.categories.rubores.id}`)
        .expect(200);

      expect(category(res)).toEqual({
        id: catalog.categories.rubores.id,
        name: 'Rubores',
        slug: 'rubores',
      });
    });

    it('responde 404 si no existe y 400 si el id no es numérico', async () => {
      await api().get('/categories/999').expect(404);
      await api().get('/categories/abc').expect(400);
    });
  });

  describe('escrituras como admin', () => {
    it('crea una categoría con slug autogenerado', async () => {
      const res = await api()
        .post('/categories')
        .set(bearer(adminToken))
        .send({ name: '  Sombras Líquidas  ' })
        .expect(201);

      expect(category(res)).toMatchObject({
        name: 'Sombras Líquidas',
        slug: 'sombras-liquidas',
      });
    });

    it('responde 409 si el nombre o el slug ya existen', async () => {
      await api()
        .post('/categories')
        .set(bearer(adminToken))
        .send({ name: 'Bases', slug: 'bases-2' })
        .expect(409);
      await api()
        .post('/categories')
        .set(bearer(adminToken))
        .send({ name: 'Bases nuevas', slug: 'bases' })
        .expect(409);
    });

    it('responde 400 con un slug inválido', async () => {
      const res = await api()
        .post('/categories')
        .set(bearer(adminToken))
        .send({ name: 'Test', slug: 'Con Espacios' })
        .expect(400);

      expect(error(res).message).toEqual([
        'slug solo admite minúsculas, números y guiones (ej: rubores-en-crema)',
      ]);
    });

    it('responde 400 si no se puede generar un slug a partir del nombre', async () => {
      const res = await api()
        .post('/categories')
        .set(bearer(adminToken))
        .send({ name: '¡¡¡' })
        .expect(400);

      expect(error(res).message).toBe(
        'No se pudo generar un slug a partir del nombre: enviá uno explícito',
      );
    });

    it('al cambiar el nombre conserva el slug', async () => {
      const res = await api()
        .patch(`/categories/${catalog.categories.rubores.id}`)
        .set(bearer(adminToken))
        .send({ name: 'Rubores y coloretes' })
        .expect(200);

      expect(category(res)).toMatchObject({
        name: 'Rubores y coloretes',
        slug: 'rubores',
      });
    });

    it('al borrar una categoría los productos se conservan, sin esa categoría', async () => {
      await api()
        .delete(`/categories/${catalog.categories.correctores.id}`)
        .set(bearer(adminToken))
        .expect(204);

      await api()
        .get(`/categories/${catalog.categories.correctores.id}`)
        .expect(404);
      const product = await api()
        .get(`/products/${catalog.products.baseBarra.id}`)
        .expect(200);
      expect(
        (product.body as { categories: { slug: string }[] }).categories.map(
          (c) => c.slug,
        ),
      ).toEqual(['bases']);
      expect(await prisma.product.count()).toBe(6);
    });

    it('responde 404 al editar o borrar una categoría inexistente', async () => {
      await api()
        .patch('/categories/999')
        .set(bearer(adminToken))
        .send({ name: 'X' })
        .expect(404);
      await api().delete('/categories/999').set(bearer(adminToken)).expect(404);
    });
  });

  describe('autorización de las escrituras', () => {
    const write = (method: 'POST' | 'PATCH' | 'DELETE') => {
      const id = catalog.categories.rubores.id;
      if (method === 'POST') {
        return api().post('/categories').send({ name: 'Nueva' });
      }
      if (method === 'PATCH') {
        return api().patch(`/categories/${id}`).send({ name: 'Otro nombre' });
      }
      return api().delete(`/categories/${id}`);
    };

    it.each(['POST', 'PATCH', 'DELETE'] as const)(
      '%s sin token responde 401',
      async (method) => {
        await write(method).expect(401);
      },
    );

    it.each(['POST', 'PATCH', 'DELETE'] as const)(
      '%s con token de customer responde 403 y no modifica nada',
      async (method) => {
        const customerToken = await loginAs(app, prisma, Role.CUSTOMER);

        await write(method).set(bearer(customerToken)).expect(403);

        const stored = await prisma.category.findMany({
          orderBy: { id: 'asc' },
        });
        expect(stored.map((c) => c.name)).toEqual([
          'Bases',
          'Rubores',
          'Correctores',
        ]);
      },
    );
  });
});
