import { JwtPayload } from "./jwt-payload.interface.ts";

declare module "express-serve-static-core"{
    interface Request{
        user?:JwtPayload
    }
}