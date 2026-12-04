import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Role } from "@prisma/client";
import { ROLES_KEY } from "../decorators/roles.decorator.js";
import { JwtPayload } from "../interfaces/jwt-payload.interface.js";


@Injectable()
export class RoleGuard implements CanActivate{
    constructor (private reflector:Reflector){};
    
    canActivate(context:ExecutionContext):boolean{
        const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY,[
            context.getHandler(),
            context.getClass()
        ])
        if (!requiredRoles || requiredRoles.length === 0){
            return true;
        }
        
        const request = context.switchToHttp().getRequest();
        const user = request.user as JwtPayload | undefined;

        if(!user || !requiredRoles.includes(user.role)){
            throw new ForbiddenException("You are not this permission");
        }
        return true;
    }


}