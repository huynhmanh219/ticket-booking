import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsOptional, IsString, MinLength } from "class-validator";


export class RegisterDto{
    @ApiProperty()
    @IsEmail()
    email:string;

    @ApiProperty()
    @IsString()
    @MinLength(6,{message:"Password must have least 6 character"})
    password:string;

    @ApiProperty()
    @IsOptional()
    @IsString()
    fullName?:string
}