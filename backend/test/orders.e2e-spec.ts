import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { OrderStatus, Role } from '../generated/prisma/enums';
import { AppModule } from '../src/app.module';
import { PaymentGateway } from '../src/payments/payment-gateway';
import { PrismaService } from '../src/prisma/prisma.service';
import { bearer, loginAs } from './utils/auth';
import { FakePaymentGateway } from './utils/fake-payment-gateway';
import { resetDatabase } from './utils/database';
import { seedCatalog } from './utils/fixtures';

type OrderJson = {
  id: string;
  status: OrderStatus;
  total: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string | null;
  createdAt: string;
  items: {
    product: {
      id: string;
      name: string;
      slug: string;
      imageUrl: string | null;
    };
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
};
type OrdersPageJson = {
  data: OrderJson[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};
type ErrorJson = { statusCode: number; message: string | string[] };

const order = (res: Response) => res.body as OrderJson;
const page = (res: Response) => res.body as OrdersPageJson;
const error = (res: Response) => res.body as ErrorJson;

const BUYER = { buyerName: 'Ana García', buyerEmail: 'ana@example.com' };

describe('Orders (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let catalog: Awaited<ReturnType<typeof seedCatalog>>;
  const api = () => request(app.getHttpServer());
  const paymentGateway = new FakePaymentGateway();

  const stockOf = async (id: string) =>
    (await prisma.product.findUniqueOrThrow({ where: { id } })).stock;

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
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /orders', () => {
    const cart = () => [
      { productId: catalog.products.ruborLiquido.id, quantity: 2 },
      { productId: catalog.products.baseBarra.id, quantity: 1 },
    ];

    it('crea una orden de invitado con el total calculado en el backend', async () => {
      const res = await api()
        .post('/orders')
        .send({ items: cart(), ...BUYER, buyerPhone: '+54 11 5555-1234' })
        .expect(201);

      // Rubor líquido 36500.50 × 2 + Base en barra 21300 × 1
      expect(order(res)).toMatchObject({
        status: OrderStatus.PENDING,
        total: 94301,
        ...BUYER,
        buyerPhone: '+54 11 5555-1234',
      });
      expect(
        order(res).items.map(({ product, quantity, unitPrice, subtotal }) => [
          product.slug,
          quantity,
          unitPrice,
          subtotal,
        ]),
      ).toEqual([
        ['base-en-barra', 1, 21300, 21300],
        ['rubor-liquido-rosa', 2, 36500.5, 73001],
      ]);

      const stored = await prisma.order.findUniqueOrThrow({
        where: { id: order(res).id },
      });
      expect(stored.userId).toBeNull();
      expect(stored.total.toString()).toBe('94301');
    });

    it('devuelve la URL de pago, creada con los precios de la base y el vencimiento de la orden', async () => {
      const res = await api()
        .post('/orders')
        .send({ items: cart(), ...BUYER })
        .expect(201);

      const { id, createdAt } = order(res);
      expect((res.body as { paymentUrl: string }).paymentUrl).toBe(
        `https://mp.test/checkout?pref_id=pref-${id}`,
      );
      expect(paymentGateway.requests).toEqual([
        {
          orderId: id,
          items: [
            {
              productId: catalog.products.baseBarra.id,
              name: 'Base en barra',
              quantity: 1,
              unitPrice: 21300,
            },
            {
              productId: catalog.products.ruborLiquido.id,
              name: 'Rubor líquido rosa',
              quantity: 2,
              unitPrice: 36500.5,
            },
          ],
          buyer: { name: 'Ana García', email: 'ana@example.com' },
          expiresAt: new Date(new Date(createdAt).getTime() + 30 * 60_000),
        },
      ]);
    });

    it('si Mercado Pago falla, responde 503, cancela la orden y devuelve el stock', async () => {
      paymentGateway.failNext = true;

      const res = await api()
        .post('/orders')
        .send({ items: cart(), ...BUYER })
        .expect(503);

      expect(error(res).message).toBe(
        'No se pudo iniciar el pago. Intentá de nuevo en unos minutos.',
      );
      const orders = await prisma.order.findMany();
      expect(orders.map((o) => o.status)).toEqual(['CANCELLED']);
      expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(15);
      expect(await stockOf(catalog.products.baseBarra.id)).toBe(18);
    });

    it('no pide un pago si la orden se rechaza', async () => {
      await api()
        .post('/orders')
        .send({
          items: [
            { productId: catalog.products.ruborLiquido.id, quantity: 16 },
          ],
          ...BUYER,
        })
        .expect(409);

      expect(paymentGateway.requests).toEqual([]);
    });

    it('descuenta el stock de cada producto', async () => {
      await api()
        .post('/orders')
        .send({ items: cart(), ...BUYER })
        .expect(201);

      expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(13);
      expect(await stockOf(catalog.products.baseBarra.id)).toBe(17);
    });

    it('permite comprar exactamente el stock disponible', async () => {
      await api()
        .post('/orders')
        .send({
          items: [
            { productId: catalog.products.ruborLiquido.id, quantity: 15 },
          ],
          ...BUYER,
        })
        .expect(201);

      expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(0);
    });

    it('asocia la orden al usuario si se envía su token', async () => {
      const token = await loginAs(app, prisma, Role.CUSTOMER);

      const res = await api()
        .post('/orders')
        .set(bearer(token))
        .send({ items: cart(), ...BUYER })
        .expect(201);

      const stored = await prisma.order.findUniqueOrThrow({
        where: { id: order(res).id },
        include: { user: true },
      });
      expect(stored.user?.email).toBe('customer@test.com');
    });

    describe('rechazos (no crean la orden ni tocan el stock)', () => {
      afterEach(async () => {
        expect(await prisma.order.count()).toBe(0);
        expect(await stockOf(catalog.products.ruborLiquido.id)).toBe(15);
        expect(await stockOf(catalog.products.baseBarra.id)).toBe(18);
      });

      it('400 si el cliente manda un precio', async () => {
        const res = await api()
          .post('/orders')
          .send({
            items: [
              {
                productId: catalog.products.ruborLiquido.id,
                quantity: 1,
                price: 1,
              },
            ],
            ...BUYER,
          })
          .expect(400);

        expect(error(res).message).toEqual([
          'items.0.property price should not exist',
        ]);
      });

      it('400 si el cliente manda un total', async () => {
        await api()
          .post('/orders')
          .send({ items: cart(), total: 1, ...BUYER })
          .expect(400);
      });

      it('400 si un producto está inactivo, nombrándolo', async () => {
        const inactive = catalog.products.baseDiscontinuada.id;

        const res = await api()
          .post('/orders')
          .send({
            items: [...cart(), { productId: inactive, quantity: 1 }],
            ...BUYER,
          })
          .expect(400);

        expect(error(res).message).toBe(
          `Estos productos no existen o no están disponibles: ${inactive}`,
        );
      });

      it('400 si un producto no existe', async () => {
        await api()
          .post('/orders')
          .send({
            items: [
              {
                productId: '00000000-0000-4000-8000-000000000000',
                quantity: 1,
              },
            ],
            ...BUYER,
          })
          .expect(400);
      });

      it('409 si falta stock de un producto, y devuelve el stock ya descontado del otro', async () => {
        const res = await api()
          .post('/orders')
          .send({
            items: [
              { productId: catalog.products.baseBarra.id, quantity: 1 },
              { productId: catalog.products.ruborLiquido.id, quantity: 16 },
            ],
            ...BUYER,
          })
          .expect(409);

        expect(error(res).message).toBe(
          'No hay stock suficiente de: Rubor líquido rosa',
        );
      });

      it('401 si el token es inválido, en vez de comprar como invitado', async () => {
        const res = await api()
          .post('/orders')
          .set(bearer('hola'))
          .send({ items: cart(), ...BUYER })
          .expect(401);

        expect(error(res).message).toBe('Token de acceso inválido o vencido');
      });
    });

    it('con compras simultáneas de la última unidad, solo una se concreta', async () => {
      const { id } = catalog.products.baseBarra;
      await prisma.product.update({ where: { id }, data: { stock: 1 } });

      const responses = await Promise.all(
        Array.from({ length: 8 }, () =>
          api()
            .post('/orders')
            .send({ items: [{ productId: id, quantity: 1 }], ...BUYER }),
        ),
      );

      expect(responses.map((r) => r.status).sort()).toEqual([
        201, 409, 409, 409, 409, 409, 409, 409,
      ]);
      expect(await stockOf(id)).toBe(0);
      expect(await prisma.order.count()).toBe(1);
    });

    it('dar de baja un producto conserva las órdenes pero impide comprarlo', async () => {
      const token = await loginAs(app, prisma, Role.CUSTOMER);
      await api()
        .post('/orders')
        .set(bearer(token))
        .send({ items: cart(), ...BUYER })
        .expect(201);
      const adminToken = await loginAs(app, prisma, Role.ADMIN);

      await api()
        .delete(`/products/${catalog.products.baseBarra.id}`)
        .set(bearer(adminToken))
        .expect(204);

      const history = await api()
        .get('/orders/me')
        .set(bearer(token))
        .expect(200);
      expect(
        page(history).data[0].items.map((item) => item.product.slug),
      ).toEqual(['base-en-barra', 'rubor-liquido-rosa']);
      await api()
        .post('/orders')
        .send({ items: cart(), ...BUYER })
        .expect(400);
    });
  });

  describe('GET /orders/me', () => {
    const buy = (productId: string, token?: string) => {
      const req = api().post('/orders');
      if (token) req.set(bearer(token));
      return req
        .send({ items: [{ productId, quantity: 1 }], ...BUYER })
        .expect(201);
    };

    it('devuelve solo las órdenes del usuario, de la más nueva a la más vieja', async () => {
      const ana = await loginAs(app, prisma, Role.CUSTOMER, 'ana@test.com');
      const otro = await loginAs(app, prisma, Role.CUSTOMER, 'otro@test.com');
      const { products } = catalog;

      await buy(products.ruborLiquido.id, ana);
      await buy(products.baseBarra.id, otro);
      await buy(products.correctorOjeras.id); // invitado con el mismo email de comprador
      await buy(products.ruborCompacto.id, ana);

      const res = await api().get('/orders/me').set(bearer(ana)).expect(200);

      expect(page(res).data.map((o) => o.items[0].product.slug)).toEqual([
        'rubor-compacto-durazno',
        'rubor-liquido-rosa',
      ]);
      expect(page(res).meta).toEqual({
        page: 1,
        limit: 12,
        total: 2,
        totalPages: 1,
      });
    });

    it('pagina el historial', async () => {
      const token = await loginAs(app, prisma, Role.CUSTOMER);
      for (const product of Object.values(catalog.products).slice(0, 3)) {
        await buy(product.id, token);
      }

      const res = await api()
        .get('/orders/me?page=2&limit=2')
        .set(bearer(token))
        .expect(200);

      expect(page(res).data).toHaveLength(1);
      expect(page(res).meta).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it('conserva el precio de la compra aunque el producto cambie después', async () => {
      const token = await loginAs(app, prisma, Role.CUSTOMER);
      await buy(catalog.products.ruborLiquido.id, token);
      await prisma.product.update({
        where: { id: catalog.products.ruborLiquido.id },
        data: { price: 99999 },
      });

      const res = await api().get('/orders/me').set(bearer(token)).expect(200);

      expect(page(res).data[0]).toMatchObject({
        total: 36500.5,
        items: [{ unitPrice: 36500.5, subtotal: 36500.5 }],
      });
    });

    it('devuelve una lista vacía si el usuario no compró nada', async () => {
      const token = await loginAs(app, prisma, Role.CUSTOMER);

      const res = await api().get('/orders/me').set(bearer(token)).expect(200);

      expect(page(res)).toEqual({
        data: [],
        meta: { page: 1, limit: 12, total: 0, totalPages: 0 },
      });
    });

    it('responde 401 sin token y 400 con una paginación inválida', async () => {
      await api().get('/orders/me').expect(401);

      const token = await loginAs(app, prisma, Role.CUSTOMER);
      await api().get('/orders/me?limit=51').set(bearer(token)).expect(400);
    });
  });
});
