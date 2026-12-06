import { Module } from '@nestjs/common';
import { PaymentGatewayModule } from '../payments/payment-gateway.module';
import { AdminOrdersController } from './admin-orders.controller';
import { OrderExpirationTask } from './order-expiration.task';
import { OrderPaymentsService } from './order-payments.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [PaymentGatewayModule],
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService, OrderExpirationTask, OrderPaymentsService],
  exports: [OrderPaymentsService],
})
export class OrdersModule {}
