import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AdminCatalogController } from './admin/admin-catalog.controller';
import { AdminController } from './admin/admin.controller';
import { AssetsModule } from './admin/catalog/assets.module';
import { ProductsModule } from './admin/catalog/products.module';
import { BookingsModule } from './admin/bookings/bookings.module';
import { CalendarModule } from './admin/calendar/calendar.module';
import { PromosModule } from './admin/promos/promos.module';
import { PaymentsModule } from './admin/payments/payments.module';
import { CustomersModule } from './admin/customers/customers.module';
import { PartnersModule } from './admin/partners/partners.module';
import { DashboardModule } from './admin/dashboard/dashboard.module';
import { RefundBackfillRepository } from './admin/refunds/refund-backfill.repository';
import { RefundBackfillService } from './admin/refunds/refund-backfill.service';
import { PlatformModule } from './admin/platform/platform.module';
import { SettingsModule } from './admin/settings/settings.module';
import { TeamModule } from './admin/team/team.module';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { CatalogController } from './catalog/catalog.controller';
import { CatalogService } from './catalog/catalog.service';
import { PriceRuleBackfillService } from './catalog/price-rule-backfill.service';
import { requestLogOptions } from './common/request-log.options';
import { VisitorThrottlerGuard } from './common/visitor-throttler.guard';
import { BookingController } from './commerce/booking.controller';
import { ClosureModule } from './commerce/closures/closure.module';
import { PromoModule } from './commerce/promos/promo.module';
import { BookingService } from './commerce/booking.service';
import { InventoryHorizonModule } from './commerce/inventory-horizon.module';
import { InventoryHorizonScheduler } from './commerce/inventory-horizon.scheduler';
import { OrderActionsModule } from './commerce/order-actions.module';
import { LatePaymentService } from './commerce/late-payment.service';
import { PendingRefundScheduler } from './commerce/pending-refund.scheduler';
import { OrderBackfillRepository } from './commerce/order-backfill.repository';
import { OrderBackfillService } from './commerce/order-backfill.service';
import { validateEnv } from './config/env';
import { ContentController } from './content/content.controller';
import { BlogService } from './content/blog.service';
import { SiteController } from './content/site.controller';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { ModelsModule } from './models.module';
import { NotificationsModule } from './notifications/notifications.module';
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
    InventoryHorizonModule,
    ClosureModule,
    PromoModule,
    OrderActionsModule,
    NotificationsModule,
    BookingsModule,
    DashboardModule,
    ProductsModule,
    AssetsModule,
    TeamModule,
    SettingsModule,
    CalendarModule,
    PromosModule,
    PaymentsModule,
    CustomersModule,
    PartnersModule,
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
    PriceRuleBackfillService,
    BlogService,
    OrderBackfillRepository,
    OrderBackfillService,
    RefundBackfillRepository,
    RefundBackfillService,
    LatePaymentService,
    BookingService,
    InventoryHorizonScheduler,
    PendingRefundScheduler,
    AuthService,
    SeedService,
    { provide: APP_GUARD, useClass: VisitorThrottlerGuard },
  ],
})
export class AppModule {}
