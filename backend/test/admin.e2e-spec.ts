import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { OrderStatus, Role } from '../generated/prisma/enums';
import { AppModule } from '../src/app.module';
import { OrderExpirationTask } from '../src/orders/order-expiration.task';
import { PaymentGateway } from '../src/payments/payment-gateway';
import { PrismaService } from '../src/prisma/prisma.service';
import { bearer, loginAs } from './utils/auth';
import { FakePaymentGateway } from './utils/fake-payment-gateway';
import { resetDatabase } from './utils/database';
import { seedCatalog } from './utils/fixtures';

type AdminOrderJson = {
  id: string;
  status: OrderStatus;
  total: number;
  buyerEmail: string;
  userId: string | null;
  paymentId: string | null;
  paymentStatus: string | null;
  updatedAt: string;
};
type PageJson<T> = { data: T[]; meta: { total: number } };
type ProductJson = {
  id: string;
  slug: string;
  stock: number;
  isActive: boolean;
};
type ErrorJson = { statusCode: number; message: string | string[] };

const orderOf = (res: Response) => res.body as AdminOrderJson;
const ordersOf = (res: Response) => res.body as PageJson<AdminOrderJson>;
const productsOf = (res: Response) => res.body as PageJson<ProductJson>;
const error = (res: Response) => res.body as ErrorJson;

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

describe('Admin (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let catalog: Awaited<ReturnType<typeof seedCatalog>>;
  let adminToken: string;
  const api = () => request(app.getHttpServer());
  const paymentGateway = new FakePaymentGateway();

  const stockOf = async (id: string) =>
    (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;

  /** Compra 2 unidades de Rubor líquido (stock 15 → 13). */
  const buy = async (buyerEmail = 'ana@example.com', token?: string) => {
    const req = api().post('/orders');
    if (token) req.set(bearer(token));
    const res = await req
      .send({
        items: [{ productId: catalog.products.ruborLiquido.id, quantity: 2 }],
        buyerName: 'Ana García',
        buyerEmail,
      })
      .expect(201);
    return (res.body as { id: string }).id;
  };

  const setStatus = (id: string, status: OrderStatus) =>
    prisma.order.update({ where: { id }, data: { status } });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PaymentGateway)
      .useValue(paymentGateway)
      .compile();

    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    paymentGateway.reset();
    await resetDatabase(prisma);
    catalog = await seedCatalog(prisma);
    adminToken = await loginAs(app, prisma, Role.ADMIN);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('autorización', () => {
    const routes = (): [string, () => request.Test][] => [
      ['GET /admin/orders', () => api().get('/admin/orders')],
      ['GET /admin/orders/:id', () => api().get(`/admin/orders/${MISSING_ID}`)],
      [
        'PATCH /admin/orders/:id/status',
        () =>
          api()
            .patch(`/admin/orders/${MISSING_ID}/status`)
            .send({ status: OrderStatus.SHIPPED }),
      ],
      ['GET /admin/products', () => api().get('/admin/products')],
      [
        'PATCH /admin/products/:id/stock',
        () =>
          api()
            .patch(`/admin/products/${catalog.products.baseBarra.id}/stock`)
            .send({ delta: 5 }),
      ],
    ];

    it('sin token, todas responden 401', async () => {
      for (const [, call] of routes()) {
        await call().expect(401);
      }
    });

    it('con token de customer, todas responden 403 y no cambian nada', async () => {
      const customerToken = await loginAs(app, prisma, Role.CUSTOMER);

      for (const [, call] of routes()) {
        await call().set(bearer(customerToken)).expect(403);
      }
      expect(await stockOf(catalog.products.baseBarra.id)).toBe(18);
    });
  });

  describe('GET /admin/orders', () => {
    it('lista las órdenes de todos, incluidas las de invitados, con los datos de pago', async () => {
      const customerToken = await loginAs(app, prisma, Role.CUSTOMER);
      await buy('ana@example.com', customerToken);
      await buy('invitado@example.com');

      const res = await api()
        .get('/admin/orders')
        .set(bearer(adminToken))
        .expect(200);

      expect(ordersOf(res).meta.total).toBe(2);
      expect(ordersOf(res).data.map((o) => o.buyerEmail)).toEqual([
        'invitado@example.com',
        'ana@example.com',
      ]);
      expect(ordersOf(res).data[0]).toMatchObject({
        userId: null,
        paymentId: null,
        paymentStatus: null,
        updatedAt: expect.any(String) as unknown,
      });
      expect(ordersOf(res).data[1].userId).toEqual(expect.any(String));
    });

    it('filtra por estado y por parte del email', async () => {
      const paid = await buy('ana@example.com');
      await setStatus(paid, OrderStatus.PAID);
      await buy('ana@example.com');
      await buy('otra@example.com');

      const byStatus = await api()
        .get('/admin/orders?status=PAID')
        .set(bearer(adminToken))
        .expect(200);
      expect(ordersOf(byStatus).data.map((o) => o.id)).toEqual([paid]);

      const byEmail = await api()
        .get('/admin/orders?email=ANA@')
        .set(bearer(adminToken))
        .expect(200);
      expect(ordersOf(byEmail).meta.total).toBe(2);
    });

    it('responde 400 con un estado inexistente', async () => {
      await api()
        .get('/admin/orders?status=PERDIDA')
        .set(bearer(adminToken))
        .expect(400);
    });
  });

  describe('GET /admin/orders/:id', () => {
    it('devuelve el detalle, 404 si no existe y 400 si el id no es UUID', async () => {
      const id = await buy();

      const res = await api()
        .get(`/admin/orders/${id}`)
        .set(bearer(adminToken))
        .expect(200);
      expect(orderOf(res)).toMatchObject({ id, total: 73001 });

      await api()
        .get(`/admin/orders/${MISSING_ID}`)
        .set(bearer(adminToken))
        .expect(404);
      await api().get('/admin/orders/abc').set(bearer(adminToken)).expect(400);
    });
  });

  describe('PATCH /admin/orders/:id/status', () => {
    const patch = (id: string, status: string) =>
      api()
        .patch(`/admin/orders/${id}/status`)
        .set(bearer(adminToken))
        .send({ status });

    it('cancelar una orden PENDING devuelve el stock y el cliente la ve cancelada', async () => {
      const customerToken = await loginAs(app, prisma, Role.CUSTOMER);
      const id = await buy('ana@example.com', customerToken);
      expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(13);

      const res = await patch(id, OrderStatus.CANCELLED).expect(200);

      expect(orderOf(res).status).toBe(OrderStatus.CANCELLED);
      expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(15);
      const mine = await api()
        .get('/orders/me')
        .set(bearer(customerToken))
        .expect(200);
      expect(ordersOf(mine).data[0].status).toBe(OrderStatus.CANCELLED);

      const again = await patch(id, OrderStatus.CANCELLED).expect(409);
      expect(error(again).message).toBe('La orden ya está en estado CANCELLED');
      expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(15);
    });

    it('sigue el flujo PAID → SHIPPED → DELIVERED', async () => {
      const id = await buy();
      await setStatus(id, OrderStatus.PAID);

      await patch(id, OrderStatus.SHIPPED).expect(200);
      const res = await patch(id, OrderStatus.DELIVERED).expect(200);

      expect(orderOf(res).status).toBe(OrderStatus.DELIVERED);
      expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(13);
    });

    it.each([
      [
        OrderStatus.PENDING,
        OrderStatus.SHIPPED,
        'No se puede pasar una orden de PENDING a SHIPPED',
      ],
      [
        OrderStatus.PAID,
        OrderStatus.CANCELLED,
        'No se puede pasar una orden de PAID a CANCELLED',
      ],
      [
        OrderStatus.DELIVERED,
        OrderStatus.CANCELLED,
        'No se puede pasar una orden de DELIVERED a CANCELLED',
      ],
    ])(
      'responde 409 de %s a %s, sin tocar el stock',
      async (from, to, message) => {
        const id = await buy();
        await setStatus(id, from);

        const res = await patch(id, to).expect(409);

        expect(error(res).message).toBe(message);
        expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(13);
      },
    );

    it.each(['PAID', 'PENDING', 'PERDIDA'])(
      'responde 400 al pedir %s',
      async (status) => {
        const id = await buy();

        const res = await patch(id, status).expect(400);

        expect(error(res).message).toEqual([
          'status debe ser uno de: SHIPPED, DELIVERED, CANCELLED',
        ]);
      },
    );

    it('responde 404 si la orden no existe', async () => {
      await patch(MISSING_ID, OrderStatus.SHIPPED).expect(404);
    });
  });

  describe('vencimiento de órdenes PENDING', () => {
    it('cancela las vencidas y devuelve su stock', async () => {
      const old = await buy();
      const recent = await buy();
      await prisma.order.update({
        where: { id: old },
        data: { createdAt: new Date(Date.now() - 31 * 60_000) },
      });
      expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(11);

      const cancelled = await app
        .get(OrderExpirationTask)
        .expirePendingOrders();

      expect(cancelled).toBe(1);
      expect(
        (await prisma.order.findUniqueOrThrow({ where: { id: old } })).status,
      ).toBe(OrderStatus.CANCELLED);
      expect(
        (await prisma.order.findUniqueOrThrow({ where: { id: recent } }))
          .status,
      ).toBe(OrderStatus.PENDING);
      expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(13);
    });
  });

  describe('GET /admin/products', () => {
    const list = (query = '') =>
      api().get(`/admin/products${query}`).set(bearer(adminToken));

    it('incluye los productos inactivos', async () => {
      const res = await list().expect(200);

      expect(productsOf(res).meta.total).toBe(6);
      expect(productsOf(res).data.map((p) => p.slug)).toContain(
        'base-discontinuada',
      );
    });

    it('filtra por isActive y por stock bajo', async () => {
      const inactive = await list('?isActive=false').expect(200);
      expect(productsOf(inactive).data.map((p) => p.slug)).toEqual([
        'base-discontinuada',
      ]);

      const lowStock = await list('?maxStock=18&isActive=true').expect(200);
      expect(productsOf(lowStock).data.map((p) => p.slug)).toEqual([
        'base-en-barra',
        'rubor-liquido-rosa',
      ]);
    });

    it('responde 400 con filtros inválidos', async () => {
      await list('?isActive=quizas').expect(400);
      await list('?maxStock=-1').expect(400);
    });
  });

  describe('PATCH /admin/products/:id/stock', () => {
    const adjust = (id: string, delta: unknown) =>
      api()
        .patch(`/admin/products/${id}/stock`)
        .set(bearer(adminToken))
        .send({ delta });

    it('suma y resta stock, y el catálogo lo refleja', async () => {
      const { id } = catalog.products.baseBarra;

      await adjust(id, 10).expect(200);
      const res = await adjust(id, -3).expect(200);

      expect((res.body as ProductJson).stock).toBe(25);
      const publicView = await api().get(`/products/${id}`).expect(200);
      expect((publicView.body as ProductJson).stock).toBe(25);
    });

    it('responde 409 si el stock quedaría negativo, sin cambiarlo', async () => {
      const { id } = catalog.products.baseBarra;

      const res = await adjust(id, -19).expect(409);

      expect(error(res).message).toBe(
        'No se pueden restar 19 unidades: el stock actual es 18',
      );
      expect(await stockOf(id)).toBe(18);
    });

    it('permite dejar el stock exactamente en 0', async () => {
      await adjust(catalog.products.baseBarra.id, -18).expect(200);

      expect(await stockOf(catalog.products.baseBarra.id)).toBe(0);
    });

    it.each([
      ['0', 0, 'delta no puede ser 0'],
      ['un decimal', 1.5, 'delta must be an integer number'],
      ['un texto', 'diez', 'delta must be an integer number'],
    ])('responde 400 con %s', async (_case, delta, message) => {
      const res = await adjust(catalog.products.baseBarra.id, delta).expect(
        400,
      );

      expect(error(res).message).toEqual([message]);
    });

    it('no pisa las compras simultáneas', async () => {
      const { id } = catalog.products.baseBarra;

      await Promise.all([
        adjust(id, 10).expect(200),
        ...Array.from({ length: 5 }, () =>
          api()
            .post('/orders')
            .send({
              items: [{ productId: id, quantity: 1 }],
              buyerName: 'Ana',
              buyerEmail: 'ana@example.com',
            })
            .expect(201),
        ),
      ]);

      expect(await stockOf(id)).toBe(18 + 10 - 5);
    });

    it('responde 404 si el producto no existe', async () => {
      await adjust(MISSING_ID, 5).expect(404);
    });
  });
});
