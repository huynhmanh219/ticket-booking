import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, Min, ValidateNested } from "class-validator";


export class CreateTicketTierDto{
    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    name:string;

    @ApiProperty()
    @IsInt()
    @Min(0)
    price:number;

    @ApiProperty()
    @IsInt()
    @Min(1)
    totalQuantity:number;

}


export class CreateEventDto{
    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    title:string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    description?:string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    location:string;

    @ApiProperty()
    @IsDateString()
    eventDate:string;
    

    @ApiProperty()
    @IsDateString()
    saleStartAt:string;


    @ApiProperty()
    @IsDateString()
    saleEndAt:string;

    @ApiProperty()
    @IsArray()
    @ArrayMinSize(1,{message:"event must have least 1 tier ticket"})
    @ValidateNested({each:true})
    @Type(()=>CreateTicketTierDto)
    ticketTiers:CreateTicketTierDto[];
}