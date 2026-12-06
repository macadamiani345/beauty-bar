import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';
import type { PreferenceRequest } from 'mercadopago/dist/clients/preference/commonTypes';
import type { Env } from '../config/env.validation';
import {
  CheckoutRequest,
  CheckoutSession,
  PaymentGateway,
  PaymentGatewayError,
  PaymentInfo,
} from './payment-gateway';

/** Ruta del webhook (la crea PaymentsController en la parte siguiente). */
export const PAYMENT_WEBHOOK_PATH = '/payments/webhook';

type PreferenceUrls = { frontendUrl: string; apiPublicUrl?: string };

/**
 * Arma la preferencia de Checkout Pro. Es una función pura para poder testearla sin red.
 * - external_reference = id de la orden: el webhook lo usa para encontrarla.
 * - Vence junto con la orden y excluye efectivo y cajeros (ticket/atm), cuyos
 *   pagos se acreditan días después, cuando la orden ya venció.
 */
export function buildPreferenceRequest(
  { orderId, items, buyer, expiresAt }: CheckoutRequest,
  { frontendUrl, apiPublicUrl }: PreferenceUrls,
  now = new Date(),
): PreferenceRequest {
  const resultUrl = `${frontendUrl}/checkout/resultado`;

  return {
    external_reference: orderId,
    items: items.map((item) => ({
      id: item.productId,
      title: item.name,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      currency_id: 'ARS',
    })),
    payer: { name: buyer.name, email: buyer.email },
    back_urls: { success: resultUrl, failure: resultUrl, pending: resultUrl },
    // auto_return (volver solo al sitio tras un pago aprobado) solo con https: con
    // URLs locales como http://localhost, Mercado Pago puede rechazar la preferencia.
    ...(frontendUrl.startsWith('https://') && { auto_return: 'approved' }),
    // Sin URL pública, las notificaciones se configuran desde el panel de Mercado Pago.
    ...(apiPublicUrl && {
      notification_url: `${apiPublicUrl}${PAYMENT_WEBHOOK_PATH}`,
    }),
    expires: true,
    expiration_date_from: now.toISOString(),
    expiration_date_to: expiresAt.toISOString(),
    payment_methods: {
      excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }],
    },
    statement_descriptor: 'BEAUTY BAR',
  };
}

@Injectable()
export class MercadoPagoGateway extends PaymentGateway {
  private readonly logger = new Logger(MercadoPagoGateway.name);
  private readonly preferences: Preference | null;
  private readonly payments: Payment | null;
  private readonly urls: PreferenceUrls;

  constructor(config: ConfigService<Env, true>) {
    super();
    const accessToken = config.get('MP_ACCESS_TOKEN', { infer: true });
    const client = accessToken
      ? new MercadoPagoConfig({ accessToken, options: { timeout: 10_000 } })
      : null;
    this.preferences = client && new Preference(client);
    this.payments = client && new Payment(client);
    this.urls = {
      frontendUrl: config.get('FRONTEND_URL', { infer: true }),
      apiPublicUrl: config.get('API_PUBLIC_URL', { infer: true }),
    };
  }

  async createCheckout(request: CheckoutRequest): Promise<CheckoutSession> {
    if (!this.preferences) {
      throw new PaymentGatewayError(
        'Mercado Pago no está configurado (falta MP_ACCESS_TOKEN)',
      );
    }

    let response: Awaited<ReturnType<Preference['create']>>;
    try {
      response = await this.preferences.create({
        body: buildPreferenceRequest(request, this.urls),
        // Si se reintenta la misma orden, Mercado Pago no crea una preferencia duplicada.
        requestOptions: { idempotencyKey: request.orderId },
      });
    } catch (error) {
      this.logger.error(
        `Mercado Pago rechazó la preferencia de la orden ${request.orderId}`,
        error instanceof Error ? error.stack : JSON.stringify(error),
      );
      throw new PaymentGatewayError('No se pudo crear la preferencia de pago');
    }

    if (!response.id || !response.init_point) {
      throw new PaymentGatewayError(
        'Mercado Pago respondió sin id o sin init_point',
      );
    }
    return { preferenceId: response.id, checkoutUrl: response.init_point };
  }

  async getPayment(paymentId: string): Promise<PaymentInfo> {
    if (!this.payments) {
      throw new PaymentGatewayError(
        'Mercado Pago no está configurado (falta MP_ACCESS_TOKEN)',
      );
    }

    let payment: Awaited<ReturnType<Payment['get']>>;
    try {
      payment = await this.payments.get({ id: paymentId });
    } catch (error) {
      this.logger.error(
        `No se pudo consultar el pago ${paymentId} en Mercado Pago`,
        error instanceof Error ? error.stack : JSON.stringify(error),
      );
      throw new PaymentGatewayError('No se pudo consultar el pago');
    }

    if (
      payment.id === undefined ||
      !payment.status ||
      payment.transaction_amount === undefined
    ) {
      throw new PaymentGatewayError(
        `Mercado Pago devolvió el pago ${paymentId} incompleto`,
      );
    }
    return {
      id: String(payment.id),
      status: payment.status,
      statusDetail: payment.status_detail ?? null,
      orderId: payment.external_reference || null,
      amount: payment.transaction_amount,
      currency: payment.currency_id ?? '',
    };
  }
}
