import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';
import { PaymentsController } from './payments.controller.js';
import { BullModule } from '@nestjs/bullmq';

@Module({
  imports:[
    BullModule.registerQueue(
      {name:"notifications"},
      {name:"orders"}
    )
  ],
  providers: [PaymentsService],
  controllers: [PaymentsController]
})
export class PaymentsModule {}
