import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ApiExceptionFilter } from './admin/platform/api-exception.filter';

/** Everything that shapes how a request is read and answered, for the app and for its specs. */
export function configureApp(app: NestExpressApplication): void {
  // Admin photo uploads arrive as base64 JSON (up to 3 MB of image).
  app.useBodyParser('json', { limit: '5mb' });
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cookieParser());
  const config = app.get(ConfigService);
  app.enableCors({ origin: config.get<string>('WEB_ORIGIN'), credentials: true });
  app.setGlobalPrefix('v1');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
}
