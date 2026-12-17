import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EventStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { EventsGateway } from '../realtime/events.gateway.js';

interface LockedTierRow{
    id:string;
    name:string;
    price:number;
    available_quantity:number;
    event_id:string;
    event_status:EventStatus;
    sale_start_at:Date;
    sale_end_at:Date
}
@Injectable()
export class OrdersService {
    constructor(
        private prisma:PrismaService,
        private redis:RedisService,
        @InjectQueue('orders') private ordersQueue:Queue,
        private eventGateway: EventsGateway
    ){}

    async createOrder(userId:string,dto:CreateOrderDto){
        if(dto.idempotencyKey){
            const existingOrder = await this.prisma.order.findUnique({where:{idempotencyKey:dto.idempotencyKey},include:{items:true}});
            if(existingOrder){
                return existingOrder;
            }
        }
        const mergedMap = new Map<string,number>();
        for (const item of dto.items){
            mergedMap.set(item.ticketTierId,(mergedMap.get(item.ticketTierId) ?? 0) + item.quantity);
        }
        const sortedItems = Array.from(mergedMap.entries())
                                .map(([ticketTierId,quantity])=>({ticketTierId,quantity}))
                                .sort((a,b)=>a.ticketTierId.localeCompare(b.ticketTierId))
        
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 15*60*1000);
        const {order, affectedEventIds} = await this.prisma.$transaction(
            async (tx) => {
                let totalAmount = 0;
                const orderItemsData:{
                    ticketTierId:string;
                    quantity:number;
                    unitPrice:number;
                }[] = [];

                const eventIds = new Set<string>();
                
                for (const item of sortedItems) {
                    const rows = await tx.$queryRaw<LockedTierRow[]>`
                    Select
                    tt.id,
                    tt.name,
                    tt.price,
                    tt.available_quantity,
                    tt.event_id,
                    e.status AS event_status,
                    e.sale_start_at,
                    e.sale_end_at
                    From ticket_tiers tt
                    join events e On e.id = tt.event_id
                    where tt.id = ${item.ticketTierId}
                    FOR UPDATE OF tt
                    `;
                    const tier = rows[0];
                    if(!tier){
                        throw new NotFoundException("Not found ticket tier any");
                    }
                    
                    if(tier.event_status !== EventStatus.PUBLISHED){
                        throw new BadRequestException("Event is not sale or cancel");
                    }

                    if(now < tier.sale_start_at || now > tier.sale_end_at){
                        throw new BadRequestException("Its is not time to event active");
                    }

                    if(tier.available_quantity < item.quantity){
                        throw new BadRequestException(`Ticket tier ${tier.name} still ${tier.available_quantity}, not enough require amount`);
                    }

                    await tx.ticketTier.update({
                        where:{id:tier.id},
                        data:{
                            availableQuantity:{decrement:item.quantity}
                        }
                    });

                    totalAmount += tier.price * item.quantity;
                    orderItemsData.push({
                        ticketTierId:tier.id,
                        quantity:item.quantity,
                        unitPrice:tier.price
                    });
                    eventIds.add(tier.event_id);
                };
                  const createdOrder  = await tx.order.create({
                        data:{
                            userId,
                            totalAmount,
                            expiresAt,
                            idempotencyKey:dto.idempotencyKey,
                            items:{
                                create:orderItemsData
                            }
                        },
                        include:{
                            items:{
                                include:{
                                    ticketTier:{select:{eventId:true    }}
                                }
                            }
                        }
                    })
                    return {order:createdOrder, affectedEventIds:Array.from(eventIds)};
            }
        );

        for(const eventId of affectedEventIds){
            await this.redis.del(`events:detail:${eventId}`);
            const tiers = await this.prisma.ticketTier.findMany({
                where:{eventId},
                select:{id:true,availableQuantity:true}
            });
            this.eventGateway.emitStockUpdate(eventId,tiers);
        }
        await this.ordersQueue.add("expire-order",
            {orderId:order.id},
            {
                delay:60*60*10*1000,
                jobId:`expire-order-${order.id}`,
                removeOnComplete:true,
                removeOnFail:100
            });
        return order;
    }

    async findMyOrders(userId:string){
        return this.prisma.order.findMany({
            where:{userId},
            orderBy:{createdAt:"desc"},
            include:{
                items:{
                    include:{
                        ticketTier:{
                            select:{name:true,eventId:true}
                        }
                    }
                }
            }
        });
    }

    async findOne(orderId:string,userId:string){
        const order = await this.prisma.order.findUnique({
            where:{id:orderId},
            include:{
                items:{include:{ticketTier:true}}
            }
        });

        if(!order){
            throw new NotFoundException("Not found this order");
        }

        if(order.userId !== userId){
            throw new ForbiddenException("You are not perrmission to read this order");
        }
        return order
    }
}
