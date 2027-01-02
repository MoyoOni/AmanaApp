import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    // Paystack's signature covers the exact bytes it sent
    rawBody: true,
  });

  app.useLogger(app.get(Logger));

  // Rate limits are per client IP. Behind the load balancer that comes from X-Forwarded-For,
  // which is only trusted from private addresses so that clients cannot fake it.
  app.set('trust proxy', ['loopback', 'linklocal', 'uniquelocal']);

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.enableCors({
    origin: process.env['ALLOWED_ORIGINS']?.split(',') ?? ['http://localhost:3000', 'http://localhost:3002'],
    credentials: true,
  });

  if (process.env['NODE_ENV'] !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Amana API')
      .setDescription('Amana Managed Procurement Marketplace API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = process.env['PORT'] ?? 3001;
  await app.listen(port);

  console.warn(`Amana API running on http://localhost:${port}/api/v1`);
  if (process.env['NODE_ENV'] !== 'production') {
    console.warn(`Swagger docs at http://localhost:${port}/api/docs`);
  }
}

bootstrap();
