import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module.js';
import { RedisModule } from './redis/redis.module.js';
import { AuthModule } from './auth/auth.module.js';
import { EventsModule } from './events/events.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { BullModule } from '@nestjs/bullmq';
import { PaymentsModule } from './payments/payments.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal:true
    }),
    PrismaModule,
    RedisModule,
    AuthModule,
    EventsModule,
    OrdersModule,
    BullModule.forRootAsync({
      inject:[ConfigService],
      useFactory:(config:ConfigService)=>({
        connection:{
          host:config.get<string>("REDIS_HOST",'localhost'),
          port:config.get<number>("REDIS_POST",6379)
        }
      })
    }),
    PaymentsModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
