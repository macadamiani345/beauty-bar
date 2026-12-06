import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Payment, Preference } from 'mercadopago';
import type { Env } from '../config/env.validation';
import {
  buildPreferenceRequest,
  MercadoPagoGateway,
} from './mercado-pago.gateway';
import { CheckoutRequest, PaymentGatewayError } from './payment-gateway';

jest.mock('mercadopago', () => ({
  MercadoPagoConfig: jest.fn(),
  Preference: jest.fn().mockImplementation(() => ({ create: jest.fn() })),
  Payment: jest.fn().mockImplementation(() => ({ get: jest.fn() })),
}));

const request: CheckoutRequest = {
  orderId: 'orden-1',
  items: [
    { productId: 'p1', name: 'Rubor líquido', quantity: 2, unitPrice: 36500.5 },
    { productId: 'p2', name: 'Base en barra', quantity: 1, unitPrice: 21300 },
  ],
  buyer: { name: 'Ana García', email: 'ana@example.com' },
  expiresAt: new Date('2026-08-10T12:30:00Z'),
};

describe('buildPreferenceRequest', () => {
  const now = new Date('2026-08-10T12:00:00Z');

  it('arma la preferencia con la orden, los precios del backend y el vencimiento', () => {
    expect(
      buildPreferenceRequest(
        request,
        {
          frontendUrl: 'https://beautybar.example.com',
          apiPublicUrl: 'https://api.beautybar.example.com',
        },
        now,
      ),
    ).toEqual({
      external_reference: 'orden-1',
      items: [
        {
          id: 'p1',
          title: 'Rubor líquido',
          quantity: 2,
          unit_price: 36500.5,
          currency_id: 'ARS',
        },
        {
          id: 'p2',
          title: 'Base en barra',
          quantity: 1,
          unit_price: 21300,
          currency_id: 'ARS',
        },
      ],
      payer: { name: 'Ana García', email: 'ana@example.com' },
      back_urls: {
        success: 'https://beautybar.example.com/checkout/resultado',
        failure: 'https://beautybar.example.com/checkout/resultado',
        pending: 'https://beautybar.example.com/checkout/resultado',
      },
      auto_return: 'approved',
      notification_url: 'https://api.beautybar.example.com/payments/webhook',
      expires: true,
      expiration_date_from: '2026-08-10T12:00:00.000Z',
      expiration_date_to: '2026-08-10T12:30:00.000Z',
      payment_methods: {
        excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }],
      },
      statement_descriptor: 'BEAUTY BAR',
    });
  });

  it('en local (http y sin URL pública) omite auto_return y notification_url', () => {
    const body = buildPreferenceRequest(
      request,
      { frontendUrl: 'http://localhost:5173' },
      now,
    );

    expect(body).not.toHaveProperty('auto_return');
    expect(body).not.toHaveProperty('notification_url');
    expect(body.back_urls?.success).toBe(
      'http://localhost:5173/checkout/resultado',
    );
  });
});

describe('MercadoPagoGateway', () => {
  const buildGateway = (env: Partial<Env>) =>
    new MercadoPagoGateway({
      get: (key: keyof Env) =>
        ({ FRONTEND_URL: 'http://localhost:5173', ...env })[key],
    } as unknown as ConfigService<Env, true>);

  const preferenceCreate = () =>
    (
      jest.mocked(Preference).mock.results.at(-1)!.value as {
        create: jest.Mock;
      }
    ).create;

  const paymentGet = () =>
    (jest.mocked(Payment).mock.results.at(-1)!.value as { get: jest.Mock }).get;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('sin MP_ACCESS_TOKEN falla con un error claro, sin llamar a Mercado Pago', async () => {
    const gateway = buildGateway({});

    await expect(gateway.createCheckout(request)).rejects.toThrow(
      new PaymentGatewayError(
        'Mercado Pago no está configurado (falta MP_ACCESS_TOKEN)',
      ),
    );
  });

  it('devuelve el id y el init_point, con la orden como clave de idempotencia', async () => {
    const gateway = buildGateway({ MP_ACCESS_TOKEN: 'TEST-token' });
    preferenceCreate().mockResolvedValue({
      id: 'pref-1',
      init_point: 'https://mp.test/checkout?pref_id=pref-1',
    });

    await expect(gateway.createCheckout(request)).resolves.toEqual({
      preferenceId: 'pref-1',
      checkoutUrl: 'https://mp.test/checkout?pref_id=pref-1',
    });
    expect(preferenceCreate()).toHaveBeenCalledWith(
      expect.objectContaining({
        requestOptions: { idempotencyKey: 'orden-1' },
      }),
    );
  });

  it('convierte un error de Mercado Pago en PaymentGatewayError', async () => {
    const gateway = buildGateway({ MP_ACCESS_TOKEN: 'TEST-token' });
    preferenceCreate().mockRejectedValue({ status: 400, message: 'invalid' });

    await expect(gateway.createCheckout(request)).rejects.toThrow(
      new PaymentGatewayError('No se pudo crear la preferencia de pago'),
    );
  });

  it('rechaza una respuesta sin init_point', async () => {
    const gateway = buildGateway({ MP_ACCESS_TOKEN: 'TEST-token' });
    preferenceCreate().mockResolvedValue({ id: 'pref-1' });

    await expect(gateway.createCheckout(request)).rejects.toThrow(
      PaymentGatewayError,
    );
  });

  describe('getPayment', () => {
    it('traduce el pago de Mercado Pago, con la orden desde external_reference', async () => {
      const gateway = buildGateway({ MP_ACCESS_TOKEN: 'TEST-token' });
      paymentGet().mockResolvedValue({
        id: 123456789,
        status: 'approved',
        status_detail: 'accredited',
        external_reference: 'orden-1',
        transaction_amount: 94301,
        currency_id: 'ARS',
      });

      await expect(gateway.getPayment('123456789')).resolves.toEqual({
        id: '123456789',
        status: 'approved',
        statusDetail: 'accredited',
        orderId: 'orden-1',
        amount: 94301,
        currency: 'ARS',
      });
      expect(paymentGet()).toHaveBeenCalledWith({ id: '123456789' });
    });

    it('sin MP_ACCESS_TOKEN falla con un error claro', async () => {
      await expect(buildGateway({}).getPayment('1')).rejects.toThrow(
        PaymentGatewayError,
      );
    });

    it('convierte un error de Mercado Pago o un pago incompleto en PaymentGatewayError', async () => {
      const gateway = buildGateway({ MP_ACCESS_TOKEN: 'TEST-token' });

      paymentGet().mockRejectedValue({ status: 404 });
      await expect(gateway.getPayment('1')).rejects.toThrow(
        new PaymentGatewayError('No se pudo consultar el pago'),
      );

      paymentGet().mockResolvedValue({ id: 1 });
      await expect(gateway.getPayment('1')).rejects.toThrow(
        PaymentGatewayError,
      );
    });
  });
});
