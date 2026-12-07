import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PaymentsService } from './payments.service.js';
import { PaymentWebhookDto } from './dto/payment-webhook.dto.js';
import { SkipThrottle } from '@nestjs/throttler';


@ApiTags("Payments")
@Controller('payments')
export class PaymentsController {
    constructor(private readonly paymentsService:PaymentsService){};


    @SkipThrottle()
    @Post("webhook")
    @HttpCode(HttpStatus.OK)
    @ApiOperation({summary:"Webhook receive result payment"})
    @ApiHeader({
        name:"x-webhook-secret",
        required:true,
        description:"Code secret is in env"
    })
    hanldeWebhook(
        @Headers('x-webhook-secret') secret:string|undefined,
        @Body()dto:PaymentWebhookDto
    ){
        return this.paymentsService.handleWebhook(secret,dto);
    }
}
