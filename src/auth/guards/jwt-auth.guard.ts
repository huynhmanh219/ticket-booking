import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Request } from "express";
import { JwtPayload } from "../interfaces/jwt-payload.interface.js";


@Injectable()
export class JwtAuthGuard implements CanActivate{
    constructor(
        private jwtService: JwtService,
        private configService: ConfigService
    ){}
    
    async canActivate(context:ExecutionContext):Promise<boolean>{
        const request = context.switchToHttp().getRequest<Request>();
        const token = this.extractTokenFromHeader(request);

        if(!token){
            throw new UnauthorizedException("Less accessToken");
        }

        try {
            const payload = await this.jwtService.verifyAsync<JwtPayload>(token,{
                secret:this.configService.get<string>("JWT_ACCESS_SECRET")
            });
            request["user"] = payload;
        } catch  {
            throw new UnauthorizedException("Access token is not invalid");
        }
        return true;
    }

    private extractTokenFromHeader(request:Request):string | undefined{
        const [type,token] =request.headers.authorization?.split(' ') ?? [];
        return type === "Bearer" ? token: undefined;
    }
    
}