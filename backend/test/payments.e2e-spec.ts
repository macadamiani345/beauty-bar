import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { OrderStatus, Role } from '../generated/prisma/enums';
import { AppModule } from '../src/app.module';
import { OrderExpirationTask } from '../src/orders/order-expiration.task';
import { PaymentGateway } from '../src/payments/payment-gateway';
import { PrismaService } from '../src/prisma/prisma.service';
import { bearer, loginAs } from './utils/auth';
import { resetDatabase } from './utils/database';
import { FakePaymentGateway } from './utils/fake-payment-gateway';
import { seedCatalog } from './utils/fixtures';
import { signedPaymentNotification } from './utils/webhook';

// Rubor líquido 36500.50 × 2
const ORDER_TOTAL = 73001;

describe('Webhook de pagos (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let catalog: Awaited<ReturnType<typeof seedCatalog>>;
  const api = () => request(app.getHttpServer());
  const paymentGateway = new FakePaymentGateway();

  const ruborStock = async () =>
    (
      await prisma.product.findUniqueOrThrow({
        where: { id: catalog.products.ruborLiquido.id },
      })
    ).stock;
  const orderInDb = (id: string) =>
    prisma.order.findUniqueOrThrow({ where: { id } });

  /** Compra 2 Rubor líquido (stock 15 → 13) y devuelve el id de la orden. */
  const buy = async (token?: string) => {
    const req = api().post('/orders');
    if (token) req.set(bearer(token));
    const res = await req
      .send({
        items: [{ productId: catalog.products.ruborLiquido.id, quantity: 2 }],
        buyerName: 'Ana García',
        buyerEmail: 'ana@example.com',
      })
      .expect(201);
    return (res.body as { id: string }).id;
  };

  /** Envía la notificación firmada de un pago, como Mercado Pago. */
  const notify = (paymentId: string, options = {}) => {
    const { query, headers, body } = signedPaymentNotification(
      paymentId,
      options,
    );
    return api().post('/payments/webhook').query(query).set(headers).send(body);
  };

  const expireOrder = async (id: string) => {
    await prisma.order.update({
      where: { id },
      data: { createdAt: new Date(Date.now() - 31 * 60_000) },
    });
    await app.get(OrderExpirationTask).expirePendingOrders();
  };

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

  describe('firma', () => {
    it.each([
      ['otra clave', () => notify('111', { secret: 'otra-clave' })],
      [
        'sin firma',
        () => api().post('/payments/webhook?data.id=111&type=payment'),
      ],
      [
        'la firma de otro pago',
        () => {
          const { headers } = signedPaymentNotification('999');
          return api()
            .post('/payments/webhook')
            .query({ 'data.id': '111', type: 'payment' })
            .set(headers);
        },
      ],
    ])('responde 401 con %s y no toca la orden', async (_case, send) => {
      const id = await buy();
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
      });

      await send().expect(401);

      expect((await orderInDb(id)).status).toBe(OrderStatus.PENDING);
    });

    it('ignora con 200 las notificaciones que no son de pagos', async () => {
      await notify('111', { type: 'merchant_order' }).expect(200);
    });
  });

  describe('pago aprobado', () => {
    it('marca la orden como PAID y el cliente lo ve en su historial', async () => {
      const token = await loginAs(app, prisma, Role.CUSTOMER);
      const id = await buy(token);
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
      });

      await notify('111').expect(200);

      expect(await orderInDb(id)).toMatchObject({
        status: OrderStatus.PAID,
        paymentId: '111',
        paymentStatus: 'approved',
      });
      const mine = await api().get('/orders/me').set(bearer(token)).expect(200);
      expect((mine.body as { data: { status: string }[] }).data[0].status).toBe(
        OrderStatus.PAID,
      );
      expect(await ruborStock()).toBe(13);
    });

    it('es idempotente: notificaciones repetidas (incluso simultáneas) no cambian nada', async () => {
      const id = await buy();
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
      });

      await Promise.all(
        Array.from({ length: 5 }, () => notify('111').expect(200)),
      );
      await notify('111').expect(200);

      expect((await orderInDb(id)).status).toBe(OrderStatus.PAID);
      expect(await ruborStock()).toBe(13);
    });

    it('no marca como pagada una orden si el monto no coincide', async () => {
      const id = await buy();
      paymentGateway.addPayment({ id: '111', orderId: id, amount: 1 });

      await notify('111').expect(200);

      expect(await orderInDb(id)).toMatchObject({
        status: OrderStatus.PENDING,
        paymentId: '111',
        paymentStatus: 'approved',
      });
    });

    it('no marca como pagada una orden si la moneda no es ARS', async () => {
      const id = await buy();
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
        currency: 'USD',
      });

      await notify('111').expect(200);

      expect((await orderInDb(id)).status).toBe(OrderStatus.PENDING);
    });

    it('un segundo pago aprobado de una orden ya pagada no la pisa y avisa que hay que reembolsarlo', async () => {
      const logError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation();
      const id = await buy();
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
      });
      paymentGateway.addPayment({
        id: '222',
        orderId: id,
        amount: ORDER_TOTAL,
      });

      await notify('111').expect(200);
      await notify('222').expect(200);

      expect(await orderInDb(id)).toMatchObject({
        status: OrderStatus.PAID,
        paymentId: '111',
      });
      expect(logError).toHaveBeenCalledWith(
        `Orden ${id} cobrada dos veces (pagos 111 y 222): reembolsar 222 a mano`,
      );
      logError.mockRestore();
    });
  });

  describe('otros estados del pago', () => {
    it('un pago rechazado se registra y la orden sigue PENDING; después puede aprobarse otro', async () => {
      const id = await buy();
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
        status: 'rejected',
      });
      paymentGateway.addPayment({
        id: '222',
        orderId: id,
        amount: ORDER_TOTAL,
      });

      await notify('111').expect(200);
      expect(await orderInDb(id)).toMatchObject({
        status: OrderStatus.PENDING,
        paymentId: '111',
        paymentStatus: 'rejected',
      });

      await notify('222').expect(200);
      expect(await orderInDb(id)).toMatchObject({
        status: OrderStatus.PAID,
        paymentId: '222',
        paymentStatus: 'approved',
      });
    });

    it('un reembolso de una orden pagada actualiza el estado del pago, no el de la orden', async () => {
      const id = await buy();
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
      });
      await notify('111').expect(200);

      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
        status: 'refunded',
      });
      await notify('111').expect(200);

      expect(await orderInDb(id)).toMatchObject({
        status: OrderStatus.PAID,
        paymentStatus: 'refunded',
      });
    });
  });

  describe('orden vencida que se paga igual', () => {
    it('si hay stock, la reactiva como PAID y vuelve a reservar el stock', async () => {
      const id = await buy();
      await expireOrder(id);
      expect(await ruborStock()).toBe(15);
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
      });

      await notify('111').expect(200);

      expect((await orderInDb(id)).status).toBe(OrderStatus.PAID);
      expect(await ruborStock()).toBe(13);
    });

    it('con notificaciones simultáneas, reserva el stock una sola vez', async () => {
      const id = await buy();
      await expireOrder(id);
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
      });

      await Promise.all(
        Array.from({ length: 5 }, () => notify('111').expect(200)),
      );

      expect((await orderInDb(id)).status).toBe(OrderStatus.PAID);
      expect(await ruborStock()).toBe(13);
    });

    it('si ya no hay stock, la deja cancelada y registra el pago para reembolsarlo', async () => {
      const id = await buy();
      await expireOrder(id);
      await prisma.product.update({
        where: { id: catalog.products.ruborLiquido.id },
        data: { stock: 1 },
      });
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
      });

      await notify('111').expect(200);

      expect(await orderInDb(id)).toMatchObject({
        status: OrderStatus.CANCELLED,
        paymentId: '111',
        paymentStatus: 'approved',
      });
      expect(await ruborStock()).toBe(1);
    });
  });

  describe('errores', () => {
    it('responde 503 si no puede consultar el pago (Mercado Pago reintenta)', async () => {
      const id = await buy();
      paymentGateway.addPayment({
        id: '111',
        orderId: id,
        amount: ORDER_TOTAL,
      });
      paymentGateway.failNext = true;

      await notify('111').expect(503);

      expect((await orderInDb(id)).status).toBe(OrderStatus.PENDING);
    });

    it('ignora con 200 un pago de una orden que no existe', async () => {
      paymentGateway.addPayment({
        id: '111',
        orderId: '00000000-0000-4000-8000-000000000000',
        amount: ORDER_TOTAL,
      });

      await notify('111').expect(200);
    });

    it('ignora con 200 un pago sin external_reference', async () => {
      paymentGateway.addPayment({ id: '111', amount: ORDER_TOTAL });

      await notify('111').expect(200);
    });
  });
});
