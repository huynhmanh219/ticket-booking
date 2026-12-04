import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";


@Processor("notifications")
export class NotificationProcessor extends WorkerHost{
    private readonly logger = new Logger(NotificationProcessor.name);

    async process(job:Job<{email:string;orderId:string;ticketCodes:string[]}>):Promise<void>{
        if(job.name !== "send-ticket-email") return;

        const {email,orderId,ticketCodes} = job.data;

        this.logger.log(`[Email sent] to ${email} | Order ${orderId} | Ticket Code: ${ticketCodes.join(", ")}`);
    }
}