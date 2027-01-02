import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module';
import { startErrorTracking } from './common/error-tracking';
import { configureApp } from './configure-app';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    // Paystack's signature covers the exact bytes it sent
    rawBody: true,
  });

  app.useLogger(app.get(Logger));
  // After the app is created, because that reads the .env file
  startErrorTracking();

  configureApp(app);

  app.enableCors({
    origin: process.env['ALLOWED_ORIGINS']?.split(',') ?? ['http://localhost:3000'],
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
