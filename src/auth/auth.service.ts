import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis/redis.service.js';
import { RegisterDto } from './dto/register.dto.js';
import bcrypt from 'bcryptjs';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
    constructor(
        private prisma: PrismaService,
        private jwtService: JwtService,
        private configService:ConfigService,
        private redis:RedisService
    ){}
    
    async register(dto:RegisterDto){
        const existingUser = await this.prisma.user.findUnique({where:{email:dto.email}})  
        if(existingUser){
            throw new ConflictException("Email was used ");
        }
        const passwordHash = await bcrypt.hash(dto.password,10);
        const user = await this.prisma.user.create({
            data:{
                email:dto.email,
                passwordHash,
                fullName:dto.fullName
            },
            select:{
                id:true,
                email:true,
                fullName:true,
                role:true,
                createdAt:true
            }
        })
        return user;
    }

    async login(dto:LoginDto){
        const user = await this.prisma.user.findUnique({where:{email:dto.email}})
        if(!user){
            throw new UnauthorizedException("Email or password is not correct")
        }

        const isMatch = await bcrypt.compare(dto.password,user.passwordHash);
        if(!isMatch){
            throw new UnauthorizedException("Email or password is not correct")
        }
        return this.generateTokens(user.id,user.email,user.role);
    }
    private async generateTokens(userId:string,email:string,role:string){
        const payload = {sub:userId,email,role};

        const [accessToken,refreshToken] = await Promise.all([
            this.jwtService.signAsync(payload,{
                secret: this.configService.get<string>("JWT_ACCESS_SECRET"),
                expiresIn: this.configService.get("JWT_ACCESS_EXPIRES_IN","1d"),
            }),
            this.jwtService.signAsync(payload,{
                secret:this.configService.get<string>("JWT_REFRESH_SECRET"),
                expiresIn: this.configService.get("JWT_REFRESH_EXPIRES_IN","7d")
            })
        ])

        await this.redis.set(
            `refresh_token:${userId}`,
            refreshToken,
            `EX`,
            60*60*24*7
        )
        return {accessToken,refreshToken};
    }

    async refreshTokens(refreshToken:string){
        try {
            const payload = await this.jwtService.verifyAsync<{
                sub:string;
                email:string;
                role:string;
            }>(refreshToken,{
                secret:this.configService.get<string>("JWT_REFRESH_SECRET"),
            });

            const storedToken = await this.redis.get(`refresh_token:${payload.sub}`);
            if(!storedToken || storedToken !== refreshToken){
                throw new UnauthorizedException("Refresh token is invalid or revoke token");
            }
            return this.generateTokens(payload.sub,payload.email,payload.role);
        } catch {
            throw new UnauthorizedException("Refresh token is invalid or revoke token");
        }
    }
    
    async logout(userId: string) {
        await this.redis.del(`refresh_token:${userId}`);
        return { message: 'Đăng xuất thành công' };
    }

    async getMe(userId:string){
        return this.prisma.user.findUnique({where:{id:userId},
        select:{
            id:true,
            email:true,
            fullName:true,
            role:true,
            createdAt:true
        }
        })
    }
}
