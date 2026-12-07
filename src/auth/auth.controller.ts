import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { RoleGuard } from './guards/roles.guards.js';
import { Roles } from './decorators/roles.decorator.js';
import { Role } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';


@ApiTags("Auth")
@Controller('auth')
export class AuthController {
    constructor(private readonly authService:AuthService){}
    
    @Post("register")
    register(@Body() dto:RegisterDto){
        return this.authService.register(dto);
    }

    @Throttle({default:{limit:5,ttl:60000}})
    @Post('login')
    @HttpCode(HttpStatus.OK)
    login(@Body() dto:LoginDto){
        return this.authService.login(dto);
    }

    @Post('refresh')
    @HttpCode(HttpStatus.OK)
    refresh(@Body()dto:RefreshTokenDto){
        return this.authService.refreshTokens(dto.refreshToken);
    }
    
   
    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard)
    @Get("me")
    getMe(@CurrentUser("sub") userId:string){
        return this.authService.getMe(userId);
    }

    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard)
    @Post("logout")
    @HttpCode(HttpStatus.OK)
    logout(@CurrentUser('sub') userId:string){
        return this.authService.logout(userId);
    }

    @ApiBearerAuth()
    @UseGuards(JwtAuthGuard,RoleGuard)
    @Roles(Role.ADMIN)
    @Get("admin-test")
    adminTest(){
        return {message:"Hello admin"};
    }
}
