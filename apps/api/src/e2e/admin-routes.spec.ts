/** B14: no admin route ships without the staff guard, a permission and a response contract. */
import {
  Controller,
  Get,
  Module,
  Post,
  UseGuards,
  type INestApplication,
  type Type,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { adminRouteProblems } from '../admin/platform/admin-routes';
import { AdminController, Can } from '../admin/platform/admin-controller.decorator';
import { RESPONSE_SCHEMAS } from '../admin/platform/contract-manifest';
import { StaffGuard } from '../admin/platform/staff.guard';
import { stopMemoryMongo } from '../database/memory-mongo';

jest.setTimeout(120_000);

@Controller('admin/open')
class UnguardedController {
  @Get()
  @Can('bookings.read')
  list() {
    return [];
  }
}

@AdminController('forgetful')
class ForgetfulController {
  @Post('save')
  save() {
    return {};
  }

  @Get()
  @Can('bookings.read')
  list() {
    return [];
  }
}

/** The staff guard alone, without what `@AdminController` adds beside it. */
@Controller('admin/half')
@UseGuards(StaffGuard)
class HalfGuardedController {
  @Get()
  @Can('bookings.read')
  list() {
    return [];
  }
}

@Module({ controllers: [UnguardedController, ForgetfulController, HalfGuardedController] })
class BrokenModule {}

let app: INestApplication;

async function problemsWith(extra: Type[] = []) {
  Object.assign(process.env, { NODE_ENV: 'test', MONGO_MEMORY: 'true', SEED_ON_BOOT: 'false' });
  // Imported after the env is set: ConfigModule reads it when the module loads.
  const { AppModule } = await import('../app.module');
  // Modules not yet registered in the app are walked too.
  const { BookingsModule } = await import('../admin/bookings/bookings.module');
  const { DashboardModule } = await import('../admin/dashboard/dashboard.module');
  const { ProductsModule } = await import('../admin/catalog/products.module');
  const { AssetsModule } = await import('../admin/catalog/assets.module');
  const { TeamModule } = await import('../admin/team/team.module');
  const { SettingsModule } = await import('../admin/settings/settings.module');
  const { CalendarModule } = await import('../admin/calendar/calendar.module');
  const { PromosModule } = await import('../admin/promos/promos.module');
  const { PaymentsModule } = await import('../admin/payments/payments.module');
  const { CustomersModule } = await import('../admin/customers/customers.module');
  const { PartnersModule } = await import('../admin/partners/partners.module');
  const modules = [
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
  ];
  const imports = [...modules, AppModule, ...extra];
  const moduleRef = await Test.createTestingModule({ imports }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  await app.init();
  return adminRouteProblems(app, RESPONSE_SCHEMAS);
}

afterEach(async () => {
  await app.close();
});

afterAll(async () => {
  await stopMemoryMongo();
});

describe('admin routes', () => {
  it('all have the staff guard, a permission and, unless legacy, a response schema', async () => {
    expect(await problemsWith()).toEqual([]);
  });

  it('are reported when one of the three is missing', async () => {
    const problems = await problemsWith([BrokenModule]);

    expect(problems.sort()).toEqual([
      'GET /admin/forgetful: no response schema',
      'GET /admin/half: no cross-site guard',
      'GET /admin/half: no response schema',
      'GET /admin/open: no cross-site guard',
      'GET /admin/open: no response schema',
      'GET /admin/open: no staff guard',
      'POST /admin/forgetful/save: no permission',
      'POST /admin/forgetful/save: no response schema',
    ]);
  });

  it('are reported when the manifest names a route that does not exist', async () => {
    await problemsWith();

    const extra = { ...RESPONSE_SCHEMAS, 'GET /admin/gone': RESPONSE_SCHEMAS['GET /admin/me'] };

    expect(adminRouteProblems(app, extra)).toEqual(['GET /admin/gone: in the manifest only']);
  });
});
