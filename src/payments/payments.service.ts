import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PaymentWebhookDto } from './dto/payment-webhook.dto.js';
import { OrderStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import { Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';


@Injectable()
export class PaymentsService {
    constructor(
        private prisma:PrismaService,
        private redis: RedisService,
        private configService:ConfigService,
        @InjectQueue("notifications") private notificationsQueue: Queue,
        @InjectQueue("orders") private ordersQueue:Queue,
        @Inject('NOTIFICATION_SERVICE') private notificationClient:ClientProxy
    ){}

    async handleWebhook(secret:string | undefined, dto:PaymentWebhookDto){
        const expectdSecret = this.configService.get<string>("PAYMENT_WEBHOOK_SECRET");
        if(!secret || secret !== expectdSecret){
            throw new UnauthorizedException("Webhook secret is invalid");
        }

        const result = await this.prisma.$transaction(async(tx)=>{
            const lockOrders = await tx.$queryRaw<{id:string;user_id:string;status:OrderStatus}[]>
            `
            SELECT id,user_id,status
            FROM orders
            WHERE id = ${dto.orderId}
            FOR UPDATE
            `
            const order = lockOrders[0];
            if(!order){
                throw new NotFoundException("Not found this order");
            }

            if(order.status === OrderStatus.PAID){
                return{
                    alreadyPaid:true,
                    ticketCodes:[],
                    userEmail:"",
                    affectedEventIds:[]
                };
            }

            if(order.status !== OrderStatus.PENDING){
                throw new BadRequestException(`This order is status ${order.status}, you can not payment`);
            }

            const orderDetails = await tx.order.findUniqueOrThrow({
                where:{id:order.id},
                include:{
                    user:{select:{email:true}},
                    items:{include:{ticketTier:{select:{eventId:true}}}}
                }
            });


            if(dto.status === "FAILED"){
                await tx.order.update({
                    where:{id:order.id},
                    data:{status:OrderStatus.CANCELLED}
                });
           

            const eventIds = new Set<string>();
            for (const item of orderDetails.items) {
                await tx.ticketTier.update({
                    where:{id:item.ticketTierId},
                    data:{availableQuantity:{increment:item.quantity}}
                });
                eventIds.add(item.ticketTier.eventId);
            }
            return{
                alreadyPaid:false,
                failed:true,
                ticketCodes:[],
                userEmail:orderDetails.user.email,
                affectedEventIds:Array.from(eventIds),
            };
            }
            await tx.order.update({
                where:{id:order.id},
                data:{status:OrderStatus.PAID}
            });

            const ticketsToCreate:{
                orderId:string;
                ticketTierId:string;
                userId:string;
                ticketCode:string;
            }[] = [];

            for (const item of orderDetails.items) {
                for (let i = 0; i < item.quantity; i++) {
                    ticketsToCreate.push({
                        orderId:order.id,
                        ticketTierId:item.ticketTierId,
                        userId:order.user_id,
                        ticketCode:`TKT-${randomUUID().slice(0,8).toUpperCase()}`
                    });                    
                }
            }
            await tx.ticket.createMany({data:ticketsToCreate});
            return {
                alreadyPaid:false,
                failed:false,
                ticketCodes:ticketsToCreate.map((t)=>t.ticketCode),
                userEmail:orderDetails.user.email,
                affectedEventIds:[],
            };
        });
        if(result.alreadyPaid){
            return {message: `Order was payment before`};
        }
        if(result.failed){
            for (const eventId of result.affectedEventIds) {
                await this.redis.del(`events:detail:${eventId}`);
            }
            return {message:`Payment failed, this order was canceled and refund money`};
        }

        await this.ordersQueue.remove(`expire-order-${dto.orderId}`);

        await this.notificationsQueue.add('send-ticket-email',{
            email:result.userEmail,
            orderId:dto.orderId,
            ticketCode:result.ticketCodes
        });
        this.notificationClient.emit('order.paid',{
            email:result.userEmail,
            orderId:dto.orderId,
            ticketCodes:result.ticketCodes
        })
        return {
            message:"Payment is sucessfull, ticket was released",
            ticketCodes:result.ticketCodes
        }
        
    }
    
}
