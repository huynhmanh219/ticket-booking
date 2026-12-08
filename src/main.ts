import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';

async function bootstrap() {
  const app = await NestFactory.create(AppModule,{bufferLogs:true});
  app.useLogger(app.get(Logger));

  app.use(helmet({contentSecurityPolicy:false})); //content Securitypolicy fix UI because CSP on swagger
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist:true,
      forbidNonWhitelisted:true,
      transform:true
    })
  )
  app.setGlobalPrefix("api");

  const swaggerConfig = new DocumentBuilder()
  .setTitle("Ticket Booking Api")
  .setDescription("System ticket booking & anti Race Condition")
  .setVersion(`1.0`)
  .addBearerAuth()
  .build()
  
  const document = SwaggerModule.createDocument(app,swaggerConfig);
  SwaggerModule.setup('api/docs',app,document);

  const configService = app.get(ConfigService);
  const port = configService.get<number>("PORT",3001);

  await app.listen(port);
}
await bootstrap();
