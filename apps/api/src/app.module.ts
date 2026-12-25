import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'crypto';
import { AdminCatalogController } from './admin/admin-catalog.controller';
import { AdminController } from './admin/admin.controller';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { CatalogController } from './catalog/catalog.controller';
import { CatalogService } from './catalog/catalog.service';
import { VisitorThrottlerGuard } from './common/visitor-throttler.guard';
import { BookingController } from './commerce/booking.controller';
import { BookingService } from './commerce/booking.service';
import { InventoryHorizonRepository } from './commerce/inventory-horizon.repository';
import { InventoryHorizonScheduler } from './commerce/inventory-horizon.scheduler';
import { InventoryHorizonService } from './commerce/inventory-horizon.service';
import { LatePaymentService } from './commerce/late-payment.service';
import { OrderStateRepository } from './commerce/order-state.repository';
import { validateEnv } from './config/env';
import { ContentController } from './content/content.controller';
import { BlogService } from './content/blog.service';
import { SiteController } from './content/site.controller';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { ModelsModule } from './models.module';
import { MailService } from './notifications/mail.service';
import { SeedService } from './seed/seed.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: ['.env', '../../.env'],
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        genReqId: (req, res) => {
          const header = req.headers['x-request-id'];
          const id = (Array.isArray(header) ? header[0] : header) ?? randomUUID();
          res.setHeader('x-request-id', id);
          return id;
        },
        redact: ['req.headers.authorization', 'req.headers.cookie'],
        level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
        transport:
          process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'test'
            ? undefined
            : { target: 'pino-pretty', options: { singleLine: true } },
      },
    }),
    // 180 requests a minute per client unless THROTTLE_LIMIT says otherwise (e2e and dev only).
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        { ttl: 60000, limit: config.get<number>('THROTTLE_LIMIT') ?? 180 },
      ],
    }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({ secret: config.get<string>('JWT_ACCESS_SECRET') }),
    }),
    DatabaseModule,
    ModelsModule,
  ],
  controllers: [
    HealthController,
    CatalogController,
    ContentController,
    BookingController,
    AuthController,
    AdminController,
    AdminCatalogController,
    SiteController,
  ],
  providers: [
    CatalogService,
    BlogService,
    MailService,
    OrderStateRepository,
    LatePaymentService,
    BookingService,
    InventoryHorizonRepository,
    InventoryHorizonService,
    InventoryHorizonScheduler,
    AuthService,
    SeedService,
    { provide: APP_GUARD, useClass: VisitorThrottlerGuard },
  ],
})
export class AppModule {}
