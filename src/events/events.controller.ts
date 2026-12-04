import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { EventsService } from './events.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RoleGuard } from '../auth/guards/roles.guards.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '@prisma/client';
import { CreateEventDto } from './dto/create-event.dto.js';
import { UpdateEventDto } from './dto/update-event.dto.js';
import { QueryEventsDto } from './dto/query-events.dto.js';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';


@ApiTags("Events")
@Controller('events')
export class EventsController {
    constructor(private readonly eventsService:EventsService){}

    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard,RoleGuard)
    @Roles(Role.ADMIN)
    @Post()
    create(@Body() dto:CreateEventDto){
        return this.eventsService.create(dto);
    }
   
    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard,RoleGuard)
    @Roles(Role.ADMIN)
    @Patch(":id")
    update(
        @Param("id",ParseUUIDPipe) id:string,
        @Body() dto:UpdateEventDto
    ){
        return this.eventsService.update(id,dto);
    }

    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard, RoleGuard)
    @Roles(Role.ADMIN)
    @Delete(':id')
    remove(@Param('id', ParseUUIDPipe) id: string) {
        return this.eventsService.remove(id);
    }

    @Get()
    findAll(@Query() query:QueryEventsDto){
        return this.eventsService.findAll(query);
    }

    @Get(":id")
    findOne(@Param("id",ParseUUIDPipe) id:string){
        return this.eventsService.fineOne(id);
    }
}
