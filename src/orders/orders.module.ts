import { Module } from '@nestjs/common';
import { OrderController } from './orders.controller';
import { OrderRepository } from './orders.repository';
import { OrderService } from './orders.service';
import { OrderPolicy } from './policies/order.policy';

@Module({
  controllers: [OrderController],
  providers: [OrderRepository, OrderService, OrderPolicy],
  exports: [OrderRepository, OrderService],
})
export class OrderModule {}
