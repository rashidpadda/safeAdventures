import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { IncomingMessage } from 'http';
import helmet from 'helmet';
import { ApiExceptionFilter } from './admin/platform/api-exception.filter';

const BODY_LIMIT = '100kb';
/** The one route taking a photo, as base64 JSON: up to 3 MB of image. */
const UPLOAD_PATH = /^\/v1\/admin\/assets\/?(\?|$)/i;
const UPLOAD_LIMIT = '5mb';

const isJsonUpload = (request: IncomingMessage) =>
  UPLOAD_PATH.test(request.url ?? '') &&
  (request.headers['content-type'] ?? '').startsWith('application/json');

/** Everything that shapes how a request is read and answered, for the app and for its specs. */
export function configureApp(app: NestExpressApplication): void {
  // First, so it has read an upload before the smaller limit below sees it.
  app.useBodyParser('json', { limit: UPLOAD_LIMIT, type: isJsonUpload });
  app.useBodyParser('json', { limit: BODY_LIMIT });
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
