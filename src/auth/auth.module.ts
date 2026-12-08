import { Module } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtModule } from '@nestjs/jwt';


@Module({
  imports:[JwtModule.register({})],
  providers: [AuthService],
  controllers: [AuthController],
  exports:[JwtModule]
})
export class AuthModule {}
