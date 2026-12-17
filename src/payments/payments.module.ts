import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';
import { PaymentsController } from './payments.controller.js';
import { BullModule } from '@nestjs/bullmq';
import {ClientsModule, Transport} from "@nestjs/microservices";

@Module({
  imports:[
    BullModule.registerQueue(
      {name:"notifications"},
      {name:"orders"}
    ),
    ClientsModule.register([
      {
        name:"NOTIFICATION_SERVICE",
        transport:Transport.RMQ,
        options:{
          urls:['amqp://guest:guest@localhost:5672'],
          queue:'notifications_queue',
          queueOptions:{durable:true}
        }
      }
    ])
  ],
  providers: [PaymentsService],
  controllers: [PaymentsController]
})
export class PaymentsModule {}
