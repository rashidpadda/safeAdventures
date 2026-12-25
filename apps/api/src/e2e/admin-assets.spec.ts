/** B40a: photo upload. What a file is, is read from its bytes. */
import { getModelToken } from '@nestjs/mongoose';
import { uploadResponseSchema } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { Asset, AuditLog } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/catalog/assets.module')).AssetsModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

const JPEG = [0xff, 0xd8, 0xff, 0xe0];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WEBP = [...Buffer.from('RIFF\0\0\0\0WEBP')];

const dataUrl = (type: string, bytes: number[] | Buffer) =>
  `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;
const upload = (body: object, browser = admin) => browser.post('/admin/assets', body);
const stored = () => model<Asset>(Asset.name).countDocuments();

describe('POST /admin/assets', () => {
  it.each([
    ['image/jpeg', JPEG],
    ['image/png', PNG],
    ['image/webp', WEBP],
  ])('stores a %s, serves it, and records it', async (type, bytes) => {
    const reply = await upload({ name: 'dune.photo', dataUrl: dataUrl(type, bytes) });

    expect(reply.status).toBe(201);
    const made = uploadResponseSchema.parse(reply.body);
    const served = await fetch(`${t.base.replace(/\/v1$/, '')}${made.url}`);
    expect(served.headers.get('content-type')).toContain(type);
    const audits = model<AuditLog>(AuditLog.name);
    expect(await audits.countDocuments({ action: 'asset.upload', entityId: made.id })).toBe(1);
  });

  it.each([
    ['bytes that are not what it says', dataUrl('image/png', JPEG)],
    ['a page dressed as a photo', dataUrl('image/jpeg', Buffer.from('<script>alert(1)</script>'))],
    ['a type it does not take', dataUrl('image/gif', Buffer.from('GIF89a'))],
    ['no data URL at all', 'https://example.test/photo.jpg'],
    ['more than 3 MB', dataUrl('image/jpeg', Buffer.alloc(3 * 1024 * 1024 + 1, 0xff))],
  ])('refuses %s, storing nothing', async (_case, url) => {
    const before = await stored();

    const reply = await upload({ name: 'x', dataUrl: url });

    expect(reply.status).toBeGreaterThanOrEqual(400);
    expect(reply.status).toBeLessThan(500);
    expect(await stored()).toBe(before);
  });

  it('needs a signed-in member who may edit the catalogue', async () => {
    const body = { name: 'x', dataUrl: dataUrl('image/jpeg', JPEG) };
    const customer = new Client(t.base);
    const account = { name: 'Test Guest', email: 'asset@example.test', password: 'NewGuest!2026' };
    await customer.post('/auth/register', account);

    expect((await upload(body, new Client(t.base))).status).toBe(401);
    expect((await upload(body, customer)).status).toBe(403);
  });
});
