import {
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'node:crypto';
import type { Env } from '../config/env.validation';
import { OrderPaymentsService } from '../orders/order-payments.service';
import { PaymentGateway, PaymentGatewayError } from './payment-gateway';
import { PaymentsWebhookService } from './payments-webhook.service';

const SECRET = 'clave-secreta-de-test';

function signed(dataId: string, type = 'payment') {
  const requestId = 'req-1';
  const ts = '1704908010';
  const v1 = createHmac('sha256', SECRET)
    .update(`id:${dataId};request-id:${requestId};ts:${ts};`)
    .digest('hex');
  return { signature: `ts=${ts},v1=${v1}`, requestId, dataId, type };
}

describe('PaymentsWebhookService', () => {
  const payment = {
    id: '123',
    status: 'approved',
    statusDetail: 'accredited',
    orderId: 'orden-1',
    amount: 100,
    currency: 'ARS',
  };
  let gateway: { getPayment: jest.Mock };
  let orderPayments: { applyPayment: jest.Mock };

  const build = ({ secret }: { secret?: string } = { secret: SECRET }) =>
    new PaymentsWebhookService(
      { get: () => secret } as unknown as ConfigService<Env, true>,
      gateway as unknown as PaymentGateway,
      orderPayments as unknown as OrderPaymentsService,
    );

  beforeEach(() => {
    gateway = { getPayment: jest.fn().mockResolvedValue(payment) };
    orderPayments = { applyPayment: jest.fn().mockResolvedValue('paid') };
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('con firma válida consulta el pago a la pasarela y lo aplica', async () => {
    await build().handle(signed('123'));

    expect(gateway.getPayment).toHaveBeenCalledWith('123');
    expect(orderPayments.applyPayment).toHaveBeenCalledWith(payment);
  });

  it('rechaza con 401 una firma inválida, sin consultar nada', async () => {
    await expect(
      build().handle({ ...signed('123'), dataId: '999' }),
    ).rejects.toThrow(new UnauthorizedException('Firma inválida'));
    expect(gateway.getPayment).not.toHaveBeenCalled();
  });

  it('responde 503 si falta MP_WEBHOOK_SECRET (para que Mercado Pago reintente)', async () => {
    await expect(build({}).handle(signed('123'))).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(gateway.getPayment).not.toHaveBeenCalled();
  });

  it('ignora las notificaciones que no son de pagos', async () => {
    await build().handle(signed('123', 'merchant_order'));

    expect(gateway.getPayment).not.toHaveBeenCalled();
  });

  it('responde 503 si no puede consultar el pago', async () => {
    gateway.getPayment.mockRejectedValue(new PaymentGatewayError('timeout'));

    await expect(build().handle(signed('123'))).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(orderPayments.applyPayment).not.toHaveBeenCalled();
  });

  it('un error inesperado al consultar el pago no se convierte en 503', async () => {
    gateway.getPayment.mockRejectedValue(new TypeError('bug'));

    await expect(build().handle(signed('123'))).rejects.toThrow(TypeError);
    expect(orderPayments.applyPayment).not.toHaveBeenCalled();
  });
});
