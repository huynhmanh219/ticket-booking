import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';

@ApiTags("Health")
@SkipThrottle()
@Controller('health')
export class HealthController {
    constructor (
        private health: HealthCheckService,
        private Prisma: PrismaService,
        private redis: RedisService
    ){};

    @Get()
    @HealthCheck()
    @ApiOperation({summary:"Check status postgres and redis"})
    check(){
        return this.health.check([
            async()=> {
                await this.Prisma.$queryRaw`SELECT 1`;
                return {postgres:{status:'up'}}
            },
            async () =>{
                const pong = await this.redis.ping();
                if(pong !== 'PONG') throw new Error('Redis ping failed');
                return {redis:{status:'up'}}
            }
        ])
    }
}
