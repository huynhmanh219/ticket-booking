import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsInt, IsOptional, IsString, IsUUID, Max, Min, ValidateNested } from "class-validator";


export class OrderItemDto{
    @ApiProperty({example:"uuid-of-ticket"})
    @IsUUID()
    ticketTierId:string;

    @ApiProperty({example:2,minimum:1,maximum:10})
    @IsInt()
    @Min(1)
    @Max(10)
    quantity:number;
}

export class CreateOrderDto{
    @ApiProperty({type:[OrderItemDto]})
    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({each:true})
    @Type(()=> OrderItemDto)
    items:OrderItemDto[]

    @ApiPropertyOptional({example:"client-generate-uuid-v4"})
    @IsOptional()
    @IsString()
    idempotencyKey?:string
}