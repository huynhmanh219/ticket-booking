import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { PrismaService } from "../../prisma/prisma.service.js";
import { RedisService } from "../../redis/redis.service.js";
import { OrderStatus } from "@prisma/client";
import { EventsGateway } from "../../realtime/events.gateway.js";


@Processor("orders")
export class OrderExpirationProcessor extends WorkerHost{
    private readonly logger = new Logger(OrderExpirationProcessor.name);

    constructor (
        private prisma:PrismaService,
        private redis: RedisService,
        private eventGateway : EventsGateway
    ){
        super();
    }

    async process(job:Job<{orderId:string}>):Promise<void>{
        if(job.name !== "expire-order") return;

        const {orderId} = job.data;
        
        const affectedEventIds = await this.prisma.$transaction(async(tx)=>{
            const order = await tx.order.findUnique({
                where:{id:orderId},
                include:{
                    items:{
                        include:{
                            ticketTier:{select:{eventId:true}}
                        }
                    }
                }
            });
            if(!order || order.status !== OrderStatus.PENDING){
                return [];
            }

            await tx.order.update({
                where:{id:orderId},
                data:{
                    status:OrderStatus.EXPIRED
                }
            });

            const eventIds = new Set<string>();
            for (const item of order.items) {
                await tx.ticketTier.update({
                    where:{id:item.ticketTierId},
                    data:{
                        availableQuantity:{increment:item.quantity}
                    }
                });
                eventIds.add(item.ticketTier.eventId);
            }
            return Array.from(eventIds);
        });
        for (const eventId of affectedEventIds) {
            await this.redis.del(`event:detail:${eventId}`);
            const tiers = await this.prisma.ticketTier.findMany({
                where:{id:eventId},
                select:{id:true,availableQuantity:true}
            })
            this.eventGateway.emitStockUpdate(eventId,tiers);
        }
        if(affectedEventIds.length > 0){
            this.logger.warn(`Order have ${orderId} is Inexpired -> Canceled and refund ticket`);
        }
    }
}