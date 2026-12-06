import { Module } from '@nestjs/common';
import { AdminOrdersController } from './admin-orders.controller';
import { OrderExpirationTask } from './order-expiration.task';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService, OrderExpirationTask],
})
export class OrdersModule {}
