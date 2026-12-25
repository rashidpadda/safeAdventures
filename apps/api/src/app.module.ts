import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AdminCatalogController } from './admin/admin-catalog.controller';
import { AdminController } from './admin/admin.controller';
import { RefundBackfillRepository } from './admin/refunds/refund-backfill.repository';
import { RefundBackfillService } from './admin/refunds/refund-backfill.service';
import { RefundRepository } from './admin/refunds/refund.repository';
import { RefundService } from './admin/refunds/refund.service';
import { PlatformModule } from './admin/platform/platform.module';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { CatalogController } from './catalog/catalog.controller';
import { CatalogService } from './catalog/catalog.service';
import { requestLogOptions } from './common/request-log.options';
import { VisitorThrottlerGuard } from './common/visitor-throttler.guard';
import { BookingController } from './commerce/booking.controller';
import { BookingService } from './commerce/booking.service';
import { CancelService } from './commerce/cancel.service';
import { InventoryHorizonRepository } from './commerce/inventory-horizon.repository';
import { InventoryHorizonScheduler } from './commerce/inventory-horizon.scheduler';
import { InventoryHorizonService } from './commerce/inventory-horizon.service';
import { LatePaymentService } from './commerce/late-payment.service';
import { OrderBackfillRepository } from './commerce/order-backfill.repository';
import { OrderBackfillService } from './commerce/order-backfill.service';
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
    LoggerModule.forRoot({ pinoHttp: requestLogOptions(process.env.NODE_ENV) }),
    // 180 requests a minute per client unless THROTTLE_LIMIT says otherwise (e2e and dev only).
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        { ttl: 60000, limit: config.get<number>('THROTTLE_LIMIT') ?? 180 },
      ],
    }),
    // Global: the staff guard verifies tokens in whichever module a controller lives.
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({ secret: config.get<string>('JWT_ACCESS_SECRET') }),
    }),
    DatabaseModule,
    ModelsModule,
    PlatformModule,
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
    OrderBackfillRepository,
    OrderBackfillService,
    RefundBackfillRepository,
    RefundBackfillService,
    RefundRepository,
    RefundService,
    LatePaymentService,
    CancelService,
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
