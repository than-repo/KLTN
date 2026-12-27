import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import {
  type INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { PrismaClientExceptionFilter } from './common/filters/prisma-client-exception.filter';
import helmet from 'helmet';
import { urlencoded } from 'express';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import type { Server } from 'node:http';

async function bootstrap() {
  const app = await NestFactory.create<INestApplication<Server>>(AppModule, {
    rawBody: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip unknown properties
      forbidNonWhitelisted: true, // throw error on unknown properties
      transform: true, // auto-transform payloads to DTO instances
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const production = process.env.NODE_ENV === 'production';
  app.enableShutdownHooks();
  if (!production || process.env.SWAGGER_ENABLED === 'true') {
    const config = new DocumentBuilder()
      .setTitle('Swagger Example')
      .setDescription('The Elearning API description')
      .setVersion('1.0')
      .addTag('E-l')
      .build();
    const documentFactory = () => SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api', app, documentFactory);
  }

  app.use(cookieParser());

  app.useGlobalFilters(new PrismaClientExceptionFilter());
  app.useGlobalFilters(new HttpExceptionFilter());

  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
  });

  app.use(helmet());

  app.use(urlencoded({ extended: true, limit: '2mb' }));

  const frontend = process.env.FRONTEND_URL;
  if (production && !frontend) {
    throw new Error('FRONTEND_URL is required in production');
  }
  app.enableCors({
    credentials: true,
    origin: production
      ? frontend
      : [frontend || 'http://localhost:3001', 'http://localhost:3002'],
  });
  app.getHttpServer().requestTimeout = 30 * 60 * 1000;
  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
void bootstrap();
