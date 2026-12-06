import { Module } from '@nestjs/common';
import { MercadoPagoGateway } from './mercado-pago.gateway';
import { PaymentGateway } from './payment-gateway';

/** Provee la pasarela de pago (Mercado Pago). La usan las órdenes y el webhook. */
@Module({
  providers: [{ provide: PaymentGateway, useClass: MercadoPagoGateway }],
  exports: [PaymentGateway],
})
export class PaymentGatewayModule {}
