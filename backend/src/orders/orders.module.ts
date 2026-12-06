import { Module } from '@nestjs/common';
import { OrderExpirationTask } from './order-expiration.task';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, OrderExpirationTask],
})
export class OrdersModule {}
