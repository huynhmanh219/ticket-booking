
import { Logger } from "@nestjs/common";
import {ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway, WebSocketServer} from "@nestjs/websockets"
import { Server, Socket } from "socket.io";



@WebSocketGateway({
    cors:{origin:'*'}
})
export class EventsGateway implements OnGatewayConnection,OnGatewayDisconnect{
    private readonly logger = new Logger(EventsGateway.name);

    @WebSocketServer()
    server:Server;

    handleConnection(client:Socket){
        this.logger.log(`Client connection: ${client.id}`);
    }

    handleDisconnect(client:Socket){
        this.logger.log(`Client disconnection: ${client.id}`)
    }

    @SubscribeMessage('join-event')
    async handleJoinEvent(
        @MessageBody() eventId:string,
        @ConnectedSocket() client:Socket
    ){
        await client.join(`event:${eventId}`);
        return {joined:eventId};
    }

    @SubscribeMessage("leave-event")
    async handleLeaveEvent(
        @MessageBody() eventId:string,
        @ConnectedSocket() client:Socket
    ){
        await client.leave(`event:${eventId}`);
        return{left:eventId}
    }


    emitStockUpdate(
        eventId:string,
        ticketTiers:{id:string; availableQuantity:number}[]
    ){
        this.server.to(`event:${eventId}`).emit(`ticket-stock-updated`,{
            eventId,
            ticketTiers
        });
    }
}