import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation';
import { OrderPaymentsService } from '../orders/order-payments.service';
import {
  PaymentGateway,
  PaymentGatewayError,
  PaymentInfo,
} from './payment-gateway';
import { isValidWebhookSignature } from './webhook-signature';

export type WebhookNotification = {
  signature: string | undefined;
  requestId: string | undefined;
  dataId: string | undefined;
  type: string | undefined;
};

@Injectable()
export class PaymentsWebhookService {
  private readonly logger = new Logger(PaymentsWebhookService.name);
  private readonly secret: string | undefined;

  constructor(
    config: ConfigService<Env, true>,
    private readonly paymentGateway: PaymentGateway,
    private readonly orderPayments: OrderPaymentsService,
  ) {
    this.secret = config.get('MP_WEBHOOK_SECRET', { infer: true });
  }

  /**
   * 1. Valida la firma antes de mirar nada más (401 si no es de Mercado Pago).
   * 2. Ignora lo que no sea una notificación de pago.
   * 3. No confía en el contenido de la notificación: consulta el pago a Mercado Pago.
   * 4. Aplica el pago a la orden (idempotente).
   * Si Mercado Pago no responde, devuelve 503 para que reintente la notificación.
   */
  async handle({
    signature,
    requestId,
    dataId,
    type,
  }: WebhookNotification): Promise<void> {
    if (!this.secret) {
      this.logger.error(
        'Llegó una notificación de pago pero falta MP_WEBHOOK_SECRET',
      );
      throw new ServiceUnavailableException('Webhook no configurado');
    }
    if (
      !isValidWebhookSignature({
        signature,
        requestId,
        dataId,
        secret: this.secret,
      })
    ) {
      this.logger.warn(
        `Notificación con firma inválida rechazada (data.id=${dataId})`,
      );
      throw new UnauthorizedException('Firma inválida');
    }

    if (type !== 'payment' || !dataId || !/^[\w-]{1,64}$/.test(dataId)) {
      return;
    }

    let payment: PaymentInfo;
    try {
      payment = await this.paymentGateway.getPayment(dataId);
    } catch (error) {
      if (error instanceof PaymentGatewayError) {
        throw new ServiceUnavailableException(
          'No se pudo consultar el pago; reintentar más tarde',
        );
      }
      throw error;
    }

    const outcome = await this.orderPayments.applyPayment(payment);
    this.logger.log(
      `Pago ${payment.id} (${payment.status}) → orden ${payment.orderId}: ${outcome}`,
    );
  }
}
