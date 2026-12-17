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
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { HealthModule } from './health/health.module.js';
import {LoggerModule} from "nestjs-pino";
import { RealtimeModule } from './realtime/realtime.module.js';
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
    PaymentsModule,
    ThrottlerModule.forRoot([
      {
        ttl:60000, //Time window: 1 minute
        limit:60, // default max 60 request / minute for each ip
        skipIf:()=> process.env.NODE_ENV === "test"
      }
    ]),
    HealthModule,
    LoggerModule.forRoot({
      pinoHttp:{
        transport:
          process.env.NODE_ENV !== 'production' 
          ? {target:'pino-pretty',options:{singleLine:true}}
          : undefined
      }
    }),
    RealtimeModule
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide:APP_GUARD,
      useClass:ThrottlerGuard
    }
  ],
})
export class AppModule {}
