import { Get, Post, Req, type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getModelToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { can, STAFF_ROLES, type Permission } from '@safeadventures/shared';
import cookieParser from 'cookie-parser';
import { Types, type Model } from 'mongoose';
import type { AddressInfo } from 'net';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { SiteSetting, SiteSettingSchema, User, UserSchema } from '../../schemas';
import { AdminController, AnyStaff, Can } from './admin-controller.decorator';
import { StaffGuard, type StaffRequest } from './staff.guard';
import { StaffRepository } from './staff.repository';

jest.setTimeout(120_000);

const SECRET = 'staff-guard-spec-secret';
let writes = 0;

@AdminController('probe')
class ProbeController {
  @Get('bookings')
  @Can('bookings.read')
  bookings(@Req() request: StaffRequest) {
    return { staff: request.staff, user: request.user };
  }

  @Post('refunds')
  @Can('refunds.issue')
  refund() {
    writes += 1;
    return { writes };
  }

  @Get('team')
  @Can('team.manage')
  team() {
    return [];
  }

  @Get('anyone')
  @AnyStaff()
  anyone() {
    return [];
  }

  @Get('forgotten')
  forgotten() {
    return [];
  }
}

let app: INestApplication;
let base: string;
let users: Model<User>;
let jwt: JwtService;

beforeAll(async () => {
  process.env.JWT_ACCESS_SECRET = SECRET;
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      MongooseModule.forRoot(await startMemoryMongo()),
      MongooseModule.forFeature([
        { name: User.name, schema: UserSchema },
        { name: SiteSetting.name, schema: SiteSettingSchema },
      ]),
      JwtModule.register({}),
    ],
    controllers: [ProbeController],
    providers: [StaffRepository, StaffGuard],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.use(cookieParser());
  await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/admin/probe`;
  users = app.get(getModelToken(User.name));
  jwt = app.get(JwtService);
});

afterAll(async () => {
  await app?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  writes = 0;
  await users.deleteMany();
});

/** An account and the access cookie of a session it opened. */
async function signedIn(fields: Partial<User> = {}) {
  const user = await users.create({
    email: `staff-${new Types.ObjectId()}@example.test`,
    name: 'Test Staff',
    passwordHash: 'unused',
    role: 'admin',
    ...fields,
  });
  const token = jwt.sign({ sub: user.id, role: 'admin', email: user.email }, { secret: SECRET });
  return { user, cookie: `sa_access=${token}` };
}

const call = (path: string, cookie = '', method = 'GET') =>
  fetch(`${base}/${path}`, { method, headers: { cookie } });

const ROUTES: [string, string, Permission][] = [
  ['bookings', 'GET', 'bookings.read'],
  ['refunds', 'POST', 'refunds.issue'],
  ['team', 'GET', 'team.manage'],
];

describe('staff guard', () => {
  it.each(STAFF_ROLES)('lets %s in exactly where the permission map says', async (staffRole) => {
    const { cookie } = await signedIn({ staffRole });
    let allowedWrites = 0;

    for (const [path, method, permission] of ROUTES) {
      const allowed = can(staffRole, permission);
      expect((await call(path, cookie, method)).ok).toBe(allowed);
      if (allowed && method === 'POST') allowedWrites += 1;
    }

    expect(writes).toBe(allowedWrites);
  });

  it('treats an admin stored without a staff role as an owner', async () => {
    const { cookie } = await signedIn();

    expect((await call('team', cookie)).status).toBe(200);
  });

  it('refuses a customer with 403, and changes nothing', async () => {
    const { cookie } = await signedIn({ role: 'customer' });

    const reply = await call('refunds', cookie, 'POST');

    expect(reply.status).toBe(403);
    expect(writes).toBe(0);
  });

  it.each([
    ['no cookie', ''],
    ['a token that is not one', 'sa_access=nonsense'],
  ])('answers 401 to %s', async (_case, cookie) => {
    expect((await call('bookings', cookie)).status).toBe(401);
  });

  it.each(STAFF_ROLES)('opens a route for any staff member to %s', async (staffRole) => {
    const { cookie } = await signedIn({ staffRole });

    expect((await call('anyone', cookie)).status).toBe(200);
  });

  it('keeps a customer out of a route for any staff member', async () => {
    const { cookie } = await signedIn({ role: 'customer' });

    expect((await call('anyone', cookie)).status).toBe(403);
  });

  it.each(['anyone', 'bookings'])(
    'refuses a stored staff role nobody defined, on the %s route',
    async (path) => {
      const { user, cookie } = await signedIn();
      // Past the schema, as a hand-edited record would be.
      await users.collection.updateOne({ _id: user._id }, { $set: { staffRole: 'driver' } });

      expect((await call(path, cookie)).status).toBe(403);
    },
  );

  it('refuses a route that names no permission, even to an owner', async () => {
    const { cookie } = await signedIn({ staffRole: 'owner' });

    expect((await call('forgotten', cookie)).status).toBe(403);
  });

  it.each([
    ['switched off', { isActive: false }, 401],
    ['demoted to customer', { role: 'customer' }, 403],
    ['moved to a lesser role', { staffRole: 'reservations' as const }, 403],
  ])('refuses the very next request of a member %s', async (_case, change, status) => {
    const { user, cookie } = await signedIn({ staffRole: 'owner' });
    expect((await call('refunds', cookie, 'POST')).status).toBe(201);

    await users.updateOne({ _id: user._id }, change);

    expect((await call('refunds', cookie, 'POST')).status).toBe(status);
    expect(writes).toBe(1);
  });

  it('answers 401 once the account is gone', async () => {
    const { user, cookie } = await signedIn();
    await users.deleteOne({ _id: user._id });

    expect((await call('bookings', cookie)).status).toBe(401);
  });

  it('hands the handler who is asking, from the stored account', async () => {
    const { user, cookie } = await signedIn({ staffRole: 'finance' });

    const body = await (await call('bookings', cookie)).json();

    expect(body).toEqual({
      staff: { id: user.id, email: user.email, name: 'Test Staff', staffRole: 'finance' },
      user: { sub: user.id, email: user.email, role: 'admin' },
    });
  });
});
