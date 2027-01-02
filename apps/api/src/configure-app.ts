import { ValidationPipe, VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

// Shared with the end-to-end test, so that it checks the API as it really runs
export function configureApp(app: NestExpressApplication) {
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
}
