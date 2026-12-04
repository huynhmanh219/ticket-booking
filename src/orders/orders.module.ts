import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { OrdersController } from './orders.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { OrderExpirationProcessor } from './processors/order-expiration.processor.js';
import { BullModule } from '@nestjs/bullmq';

@Module({
  imports:[
    AuthModule,
    BullModule.registerQueue({
      name:"orders"
    })
  ],
  providers: [OrdersService,OrderExpirationProcessor],
  controllers: [OrdersController]
})
export class OrdersModule {}
