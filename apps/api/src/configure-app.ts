import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { IncomingMessage } from 'http';
import helmet from 'helmet';
import { ApiExceptionFilter } from './admin/platform/api-exception.filter';

/** Public routes and the webhook. */
const BODY_LIMIT = '100kb';

/** Routes that may send more. The first match reads the body, so the narrower one comes first. */
const LARGER_BODIES = [
  // A photo as base64 JSON: up to 3 MB of image.
  { path: /^\/v1\/admin\/assets\/?(\?|$)/i, limit: '5mb' },
  // Long bilingual texts: an itinerary with its FAQs, or the site's wording.
  { path: /^\/v1\/admin\//i, limit: '1mb' },
];

const isJsonFor = (path: RegExp) => (request: IncomingMessage) =>
  path.test(request.url ?? '') &&
  // Media types are case-insensitive.
  (request.headers['content-type'] ?? '').toLowerCase().startsWith('application/json');

/** Everything that shapes how a request is read and answered, for the app and for its specs. */
export function configureApp(app: NestExpressApplication): void {
  for (const { path, limit } of LARGER_BODIES) {
    app.useBodyParser('json', { limit, type: isJsonFor(path) });
  }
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
