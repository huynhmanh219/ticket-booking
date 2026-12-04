import { ApiPropertyOptional } from "@nestjs/swagger";
import { EventStatus } from "@prisma/client";
import { IsDateString, IsEnum, IsOptional, IsString } from "class-validator";



export class UpdateEventDto{
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    title?:string

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    description?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    location?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsDateString()
    eventDate?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsDateString()
    saleStartAt?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsDateString()
    saleEndAt?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsEnum(EventStatus)
    status?: EventStatus;
}