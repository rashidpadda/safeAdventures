import {
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Put,
  UseGuards,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'net';
import { ApiExceptionFilter } from './api-exception.filter';
import { CrossSiteGuard } from './cross-site.guard';

let writes = 0;

@Controller()
@UseGuards(CrossSiteGuard)
class ProbeController {
  @Get()
  read() {
    return { writes };
  }

  @Post()
  write() {
    writes += 1;
    return { writes };
  }

  @Put()
  replace() {
    return this.write();
  }

  @Patch()
  change() {
    return this.write();
  }

  @Delete()
  remove() {
    return this.write();
  }
}

let app: INestApplication;
let url: string;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({ controllers: [ProbeController] }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalFilters(new ApiExceptionFilter());
  await app.listen(0, '127.0.0.1');
  url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/`;
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  writes = 0;
});

const send = (method: string, site?: string) =>
  fetch(url, { method, headers: site ? { 'sec-fetch-site': site } : {} });

describe('cross-site guard', () => {
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'refuses a %s another site started, and changes nothing',
    async (method) => {
      for (const site of ['cross-site', 'same-site']) {
        const reply = await send(method, site);

        expect(reply.status).toBe(403);
        expect(await reply.json()).toMatchObject({ message: 'CROSS_SITE' });
      }
      expect(writes).toBe(0);
    },
  );

  it.each([
    ['from the site itself', 'same-origin'],
    ['typed or bookmarked', 'none'],
    ['from a browser that says nothing', undefined],
  ])('lets a write through %s', async (_case, site) => {
    expect((await send('POST', site)).ok).toBe(true);
    expect(writes).toBe(1);
  });

  it('lets another site read: the cookie rule and CORS cover reads', async () => {
    expect((await send('GET', 'cross-site')).status).toBe(200);
  });
});
