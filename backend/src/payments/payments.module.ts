import { Module } from '@nestjs/common';
import { MercadoPagoGateway } from './mercado-pago.gateway';
import { PaymentGateway } from './payment-gateway';

@Module({
  providers: [{ provide: PaymentGateway, useClass: MercadoPagoGateway }],
  exports: [PaymentGateway],
})
export class PaymentsModule {}
