import {
  ArgumentsHost,
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  NotImplementedException,
  Param,
  Post,
  UnauthorizedException,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerException } from '@nestjs/throttler';
import { apiErrorSchema } from '@safeadventures/shared';
import mongoose from 'mongoose';
import type { AddressInfo } from 'net';
import { ApiExceptionFilter } from './api-exception.filter';
import { DomainError } from './domain-error';

const PRIVATE = 'guest@example.test';

/** What the MongoDB driver throws for a broken unique index: the value is in the message. */
function duplicateKey() {
  const message = `E11000 duplicate key error collection: db.users index: email_1 dup key: { email: "${PRIVATE}" }`;
  return Object.assign(new Error(message), {
    name: 'MongoServerError',
    code: 11000,
    keyValue: { email: PRIVATE },
  });
}

/** The database libraries repeat the submitted value in their messages. */
function validationError() {
  const schema = new mongoose.Schema({ age: Number });
  const Model = mongoose.models.Probe ?? mongoose.model('Probe', schema);
  return new Model({ age: PRIVATE }).validateSync();
}

const thrown: Record<string, () => unknown> = {
  cast: () => new mongoose.Error.CastError('ObjectId', PRIVATE, '_id'),
  validation: validationError,
  driver: () => new mongoose.mongo.MongoServerError({ message: `bad value ${PRIVATE}` }),
  refusal: () => new DomainError(409, 'VERSION_CONFLICT'),
  fields: () => new DomainError(400, 'VALIDATION_FAILED', [{ path: 'name', message: 'Required' }]),
  snake: () => new BadRequestException('CART_EMPTY'),
  extras: () =>
    new ConflictException({ message: 'UNAVAILABLE', errors: ['NO_PRICE'], availability: { a: 1 } }),
  unauthorized: () => new UnauthorizedException(),
  forbidden: () => new ForbiddenException(),
  notFound: () => new NotFoundException('Product not found'),
  tooMany: () => new ThrottlerException(),
  notImplemented: () => new NotImplementedException('Needs a key'),
  duplicate: duplicateKey,
  crash: () => new Error(`database said no for ${'the thing'}`),
  explicit500: () => new InternalServerErrorException('table orders is broken'),
  text: () => 'a thrown string',
};

@Controller()
class ThrowingController {
  @Get(':name')
  run(@Param('name') name: string) {
    throw thrown[name]();
  }

  @Post('echo')
  echo(@Body() body: unknown) {
    return body;
  }
}

let app: INestApplication;
let base: string;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    controllers: [ThrowingController],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.use((req: { id?: string }, _res: unknown, next: () => void) => {
    req.id = 'request-42';
    next();
  });
  app.useGlobalPipes(new ValidationPipe());
  app.useGlobalFilters(new ApiExceptionFilter());
  await app.listen(0, '127.0.0.1');
  base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
});

afterAll(async () => {
  await app.close();
});

afterEach(() => jest.restoreAllMocks());

const logs = () => jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

async function answer(path: string, init?: RequestInit) {
  const response = await fetch(`${base}/${path}`, init);
  const body = await response.json();
  expect(body.statusCode).toBe(response.status);
  return body;
}

describe('error bodies', () => {
  it.each([
    ['refusal', { statusCode: 409, code: 'VERSION_CONFLICT', message: 'VERSION_CONFLICT' }],
    [
      'fields',
      {
        statusCode: 400,
        code: 'VALIDATION_FAILED',
        message: 'VALIDATION_FAILED',
        fields: [{ path: 'name', message: 'Required' }],
      },
    ],
    ['snake', { statusCode: 400, code: 'CART_EMPTY', message: 'CART_EMPTY', error: 'Bad Request' }],
    ['unauthorized', { statusCode: 401, code: 'UNAUTHORIZED', message: 'Unauthorized' }],
    ['forbidden', { statusCode: 403, code: 'FORBIDDEN', message: 'Forbidden' }],
    [
      'notFound',
      { statusCode: 404, code: 'NOT_FOUND', message: 'Product not found', error: 'Not Found' },
    ],
    [
      'tooMany',
      {
        statusCode: 429,
        code: 'TOO_MANY_REQUESTS',
        message: 'ThrottlerException: Too Many Requests',
      },
    ],
    [
      'notImplemented',
      {
        statusCode: 501,
        code: 'NOT_IMPLEMENTED',
        message: 'Needs a key',
        error: 'Not Implemented',
      },
    ],
  ])('keeps what Nest sends and adds a code: %s', async (path, expected) => {
    const body = await answer(path);

    expect(body).toEqual(expected);
    expect(apiErrorSchema.safeParse(body).success).toBe(true);
  });

  it('keeps the extra keys the storefront reads', async () => {
    expect(await answer('extras')).toEqual({
      statusCode: 409,
      code: 'UNAVAILABLE',
      message: 'UNAVAILABLE',
      errors: ['NO_PRICE'],
      availability: { a: 1 },
    });
  });

  it('answers a duplicate key with 409 and logs the index, never the value', async () => {
    const logged = logs();
    const warned = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    const body = await answer('duplicate');

    expect(body).toEqual({ statusCode: 409, code: 'CONFLICT', message: 'CONFLICT' });
    expect(logged).not.toHaveBeenCalled();
    expect(warned.mock.calls).toEqual([['Request request-42: duplicate key on index email_1']]);
  });

  it('cuts off a response that failed half way, so it cannot pass for a whole one', () => {
    logs();
    const response = { headersSent: true, destroy: jest.fn(), end: jest.fn(), status: jest.fn() };
    const host = {
      switchToHttp: () => ({ getRequest: () => ({}), getResponse: () => response }),
    } as unknown as ArgumentsHost;

    new ApiExceptionFilter().catch(new Error('stream broke'), host);

    expect(response.destroy).toHaveBeenCalled();
    expect(response.end).not.toHaveBeenCalled();
    expect(response.status).not.toHaveBeenCalled();
  });

  it.each(['crash', 'explicit500', 'text'])('says nothing about a 500: %s', async (path) => {
    logs();

    expect(await answer(path)).toEqual({
      statusCode: 500,
      code: 'INTERNAL',
      message: 'Internal server error',
    });
  });

  it('logs the stack of a 500 with the request id', async () => {
    const logged = logs();

    await answer('crash');

    expect(logged).toHaveBeenCalledWith(
      'Request request-42 failed',
      expect.stringContaining('database said no'),
    );
  });

  it.each([
    ['cast', 'CastError'],
    ['validation', 'ValidationError'],
    ['driver', 'MongoServerError'],
  ])('logs where a database %s error happened, but not its message', async (path, name) => {
    const logged = logs();

    await answer(path);

    const written = logged.mock.calls.flat().join('\n');
    expect(written).not.toContain(PRIVATE);
    expect(written).toContain('Request request-42 failed');
    expect(written).toContain(name);
    expect(written).toMatch(/\n\s+at .+:\d+:\d+/);
  });

  it.each([
    ['a body that is not JSON', '{"name":', 400, 'BAD_REQUEST'],
    ['a body too large', JSON.stringify({ name: 'x'.repeat(200_000) }), 413, 'PAYLOAD_TOO_LARGE'],
  ])('keeps the status of %s', async (_case, sent, statusCode, code) => {
    const body = await answer('echo', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: sent,
    });

    expect(body).toMatchObject({ statusCode, code });
  });
});
