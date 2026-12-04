import { Module } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RedisModule } from '../redis/redis.module.js';

@Module({
  imports:[JwtModule.register({})],
  providers: [AuthService],
  controllers: [AuthController],
  exports:[JwtModule]
})
export class AuthModule {}
