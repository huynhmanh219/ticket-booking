import { INestApplication, ValidationPipe } from "@nestjs/common"
import { App } from "supertest/types.js"
import { PrismaService } from "../src/prisma/prisma.service.js";
import { Test, TestingModule } from "@nestjs/testing";
import { AppModule } from "../src/app.module.js";
import request from "supertest"


describe("Orders Concurrency (e2e)",()=>{
    let app:INestApplication<App>;
    let prisma: PrismaService;

    let accessToken:string;
    let userId:string;
    let eventId:string;
    let tierId:string;

    beforeAll(async()=>{
        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports:[AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();
        app.useGlobalPipes(
            new ValidationPipe({
                whitelist:true,
                forbidNonWhitelisted:true,
                transform:true
            })
        );

        app.setGlobalPrefix('api');
        await app.init();

        prisma = app.get(PrismaService);


        const testEmail = `concurrency_${Date.now()}@test.com`;
        const registerRes = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({email:testEmail,password:'password123',fullName:"Tester"})
        .expect(201);

        userId = registerRes.body.id;

        const loginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({email:testEmail,password:"password123"})
        .expect(200);

        accessToken = loginRes.body.accessToken;

        const now = new Date();
        const event = await prisma.event.create({
            data:{
                title:"Concurrency Test Concert",
                location:'Test Hall',
                saleStartAt: new Date(now.getTime() - 60*60*1000),
                saleEndAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
                eventDate: new Date(now.getTime() + 48 * 60 * 60 * 1000),
                ticketTiers:{
                    create:{
                        name:"VIP Limited",
                        price:1000000,
                        totalQuantity:5,
                        availableQuantity:5
                    },
                },
            },
            include:{ticketTiers:true}
        });
        eventId = event.id;
        tierId = event.ticketTiers[0].id;
    })

    afterAll( async ()=>{
        if (userId){
            await prisma.order.deleteMany({where:{userId}});
            await prisma.user.deleteMany({where:{id:userId}});
        }
        if(eventId){
            await prisma.event.deleteMany({where:{id:eventId}});
        }
        await app.close();
    });
    
    it(`Enable accept certainly 5 ticket when send 20 request concurrency`,async()=>{
        const totalRequests = 20;

        const requests = Array.from({length:totalRequests},()=>
            request(app.getHttpServer())
                .post("/api/orders")
                .set('Authorization',`Bearer ${accessToken}`)
                .send({
                    items:[{ticketTierId:tierId,quantity:1}],
                }),
        );

        const responses = await Promise.all(requests);
        
        const successCount = responses.filter((res)=> res.status === 201).length;
        const failCount = responses.filter((res)=>res.status === 400).length;

        expect(successCount).toBe(5);
        expect(failCount).toBe(15);

        const updatedTier = await prisma.ticketTier.findFirstOrThrow({where:{id:tierId}});
        expect(updatedTier.availableQuantity).toBe(0);
        
    })
    
})