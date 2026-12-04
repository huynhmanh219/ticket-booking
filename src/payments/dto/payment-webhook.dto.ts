import { ApiProperty } from "@nestjs/swagger";
import { IsIn, IsNotEmpty, IsString, IsUUID } from "class-validator";


export class PaymentWebhookDto{
    @ApiProperty({example:"uuid cua order"})
    @IsUUID()
    orderId:string

    @ApiProperty({enum:["SUCCESS","FAILED"],example:"SUCCESS"})
    @IsIn(['SUCCESS','FAILED'])
    status:'SUCCESS' | 'FAILED'

    @ApiProperty({example:'TXN_123456789'})
    @IsString()
    @IsNotEmpty()
    transactionId:string
}