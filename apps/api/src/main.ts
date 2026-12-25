import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  configureApp(app);
  const config = app.get(ConfigService);
  const swagger = new DocumentBuilder()
    .setTitle('safeAdventures API')
    .setVersion('1')
    .addCookieAuth('sa_access')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swagger));
  // Vercel passes PORT; locally API_PORT from .env (default 4000).
  await app.listen(process.env.PORT ?? config.get<number>('API_PORT') ?? 4000);
}

void bootstrap();
