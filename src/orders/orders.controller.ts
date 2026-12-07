import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { OrdersService } from './orders.service.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { Throttle } from '@nestjs/throttler';


@ApiTags("Orders")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
    constructor(private readonly ordersService:OrdersService){}

    @Throttle({default:{limit:5,ttl:60000}})
    @Post()
    @ApiOperation({summary:"Order ticket(hold ticket in 15 minuts)"})
    create(@CurrentUser("sub") userId:string,@Body() dto:CreateOrderDto){
        return this.ordersService.createOrder(userId,dto);
    }
    
    @Get()    
    @ApiOperation({summary:"Look my list orders"})
    findMyOrders(@CurrentUser("sub") userId:string){
        return this.ordersService.findMyOrders(userId);
    }

    @Get(":id")
    @ApiOperation({summary:"look a detail order"})
    findOne(
        @Param("id",ParseUUIDPipe) id:string,
        @CurrentUser("sub") userId:string,
    ){
        return this.ordersService.findOne(id,userId);
    }

}
