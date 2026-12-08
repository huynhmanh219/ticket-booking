import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateEventDto } from './dto/create-event.dto.js';
import { UpdateEventDto } from './dto/update-event.dto.js';
import { RedisService } from '../redis/redis.service.js';
import { QueryEventsDto } from './dto/query-events.dto.js';
import { EventStatus, Prisma } from '@prisma/client';

@Injectable()
export class EventsService {
    constructor(
        private prisma:PrismaService,
        private redis: RedisService

    ){}

    async findAll(query:QueryEventsDto){
        const {page,limit,search} = query;
        const cache_key = `events:list:page=${page}:limit=${limit}:search=${search?? ""}`;

        const cached = await this.redis.get(cache_key);
        if(cached){
            return JSON.parse(cached);
        }
        const where:Prisma.EventWhereInput = {
            status:EventStatus.PUBLISHED,
            ...(search && {
                OR:[
                    {title:{contains:search,mode:"insensitive"}},
                    {location:{contains:search,mode:"insensitive"}}
                ]
            })
        };
        const skip = (page-1)*limit;

        const [data,total] = await Promise.all([
            this.prisma.event.findMany({
                where,
                skip,
                take:limit,
                orderBy:{eventDate:"asc"},
                include:{ticketTiers:true}
            }),
            this.prisma.event.count({where})
        ]);
        const result = {
            data,
            meta:{
                total,
                page,
                limit,
                totalPages:Math.ceil(total/limit),
            }
        };
        
        await this.redis.set(cache_key,JSON.stringify(result),"EX",60);
        return result;
    }
    async fineOne(id:string){
        const cache_key = `event:detail:${id}`;
        const cached = await this.redis.get(cache_key);
        if(cached){
            return JSON.parse(cached);
        }

        const event = await this.prisma.event.findUnique({
            where:{id:id},
            include:{ticketTiers:true}
        })
        if(!event){
            throw new NotFoundException("Not found this event");
        }
        await this.redis.set(cache_key,JSON.stringify(event),'EX',60);
        return event;
    }

    async create(dto:CreateEventDto){
        const saleStart = new Date(dto.saleStartAt);
        const saleEnd = new Date(dto.saleEndAt);
        const eventDate = new Date(dto.eventDate);

        if(saleStart >= saleEnd){
            throw new BadRequestException("Time sales start must have early time sales end");
        }
        if(saleEnd > eventDate){
            throw new BadRequestException("Time end not early than time event");
        }
        await this.invalidateEventCache();
        return this.prisma.event.create({
            data:{
                title:dto.title,
                description:dto.description,
                location:dto.location,
                eventDate,
                saleStartAt:saleStart,
                saleEndAt:saleEnd,
                ticketTiers:{
                    create:dto.ticketTiers.map((tier)=>({
                        name:tier.name,
                        price:tier.price,
                        totalQuantity:tier.totalQuantity,
                        availableQuantity:tier.totalQuantity
                    })),
                }
            },
            include:{
                ticketTiers:true
            }
        })
    }

    async update(id:string,dto:UpdateEventDto){
      await this.ensureEventExists(id);
      await this.invalidateEventCache(id);
      return this.prisma.event.update({
        where:{id:id},
        data:{
            // ...dto,
            title:dto.title,
            description:dto.description,
            location:dto.location,
            status:dto.status,
            ...(dto.eventDate && {eventDate: new Date(dto.eventDate)}),
            ...(dto.saleStartAt && { saleStartAt: new Date(dto.saleStartAt) }),
             ...(dto.saleEndAt && { saleEndAt: new Date(dto.saleEndAt) }),
            
        }, 
        include: {
        ticketTiers: true,
      },
      })
    }
    async remove(id:string){
        await this.ensureEventExists(id);
        await this.invalidateEventCache(id);
        await this.prisma.event.delete({where:{id}});
        return {message:"Delete is sucessfull"};
    }

    private async ensureEventExists(id:string){
        const event = await this.prisma.event.findUnique({where:{id}});
        if(!event){
            throw new NotFoundException("Not found event");
        }
        return event;
    }
    private async invalidateEventCache(eventId?:string){
        if(eventId){
            await this.redis.del(`events:detail:${eventId}`);
        }

        const stream = this.redis.scanStream({
            match:`events:list:*`,
            count:100
        })

        for await (const keys of stream){
            if((keys as string[]).length > 0){
                await this.redis.del(...(keys as string[]));
            }
        }
    }
}
