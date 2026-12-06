import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import { PaymentGatewayModule } from './payment-gateway.module';
import { PaymentsWebhookController } from './payments-webhook.controller';
import { PaymentsWebhookService } from './payments-webhook.service';

/** Webhook de Mercado Pago. */
@Module({
  imports: [OrdersModule, PaymentGatewayModule],
  controllers: [PaymentsWebhookController],
  providers: [PaymentsWebhookService],
})
export class PaymentsModule {}
