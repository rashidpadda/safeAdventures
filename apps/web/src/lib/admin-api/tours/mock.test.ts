import assert from 'node:assert/strict';
import { test } from 'node:test';
import { productSchema } from '@safeadventures/shared';
import type { ClientResult } from '../client-result.ts';
import type { CreateProductInput } from './client.ts';
import { asReadNow } from './as-read-now.ts';
import { createMockToursClient } from './mock-options.ts';

const make = () => asReadNow(createMockToursClient({ delayMs: 0, scenario: () => 'normal' }));
function dataOf<Data>(result: ClientResult<Data, string>): Data {
  assert.ok(result.ok, JSON.stringify(result));
  return result.data;
}
/** A client and the first two sample tours. */
async function withTours() {
  const client = make();
  const [first, second] = dataOf(await client.list());
  assert.ok(first && second);
  return { client, first, second };
}
const text = { en: 'Test New Tour', ar: '' };
const request: CreateProductInput = {
  slug: 'test-new-tour',
  type: 'safari',
  categorySlug: 'desert-safaris',
  citySlug: 'dubai',
  title: text,
  summary: text,
  description: text,
  meetingPoint: { lat: 25, lng: 55, text },
  durationMinutes: 60,
  confirmationType: 'instant',
  cancellation: { kind: 'non_refundable', summary: text },
  seoTitle: text,
  seoDescription: text,
  imageKey: 'dune-bashing',
};

test('a new tour is hidden, last in the list, and its Arabic stays empty', async () => {
  const client = make();
  const created = dataOf(await client.create(request));
  assert.equal(productSchema.safeParse(created).success, true);
  assert.equal(created.status, 'hidden');
  assert.equal(created.title.ar, '');
  const list = dataOf(await client.list());
  assert.equal(list.at(-1)?.id, created.id);
});

test('a web address already in use is refused on create and on change', async () => {
  const { client, first, second } = await withTours();
  const create = await client.create({ ...request, slug: first.slug });
  const change = await client.update(second.id, { slug: first.slug });
  for (const result of [create, change]) {
    assert.deepEqual(result, { ok: false, error: 'refused', reason: 'slug_taken' });
  }
  assert.equal(dataOf(await client.update(first.id, { slug: first.slug })).slug, first.slug);
});

test('a change is kept, and what a caller got cannot change the store', async () => {
  const { client, first } = await withTours();
  first.title.en = 'Changed outside';
  assert.equal(dataOf(await client.get(first.id)).title.en, 'Test Evening Safari');
  await client.update(first.id, { status: 'hidden' });
  assert.equal(dataOf(await client.get(first.id)).status, 'hidden');
});

test('an invalid change is refused and an unknown tour is not found', async () => {
  const { client, first } = await withTours();
  assert.deepEqual(await client.update(first.id, {}), { ok: false, error: 'refused' });
  assert.deepEqual(await client.get('0'.repeat(24)), { ok: false, error: 'notFound' });
});

test('a copy is hidden with its own ids, and a removed tour is gone', async () => {
  const { client, first } = await withTours();
  const copy = dataOf(await client.duplicate(first.id));
  assert.equal(copy.status, 'hidden');
  assert.equal(copy.slug, `${first.slug}-copy`);
  assert.notEqual(copy.variants[0]?.id, first.variants[0]?.id);
  assert.equal(dataOf(await client.duplicate(first.id)).slug, `${first.slug}-copy-2`);
  assert.deepEqual(dataOf(await client.remove(copy.id)), { ok: true });
  assert.deepEqual(await client.get(copy.id), { ok: false, error: 'notFound' });
});

test('a copy of a tour with the longest address and name still fits the contract', async () => {
  const client = make();
  const slug = `${'a'.repeat(39)}-${'b'.repeat(40)}`;
  const long = { en: 'N'.repeat(200), ar: 'ن'.repeat(200) };
  const source = dataOf(await client.create({ ...request, slug, title: long }));
  for (const copy of [await client.duplicate(source.id), await client.duplicate(source.id)]) {
    const tour = dataOf(copy);
    assert.deepEqual(productSchema.safeParse(tour).error?.issues ?? [], []);
    assert.ok(tour.title.en.endsWith('(copy)'));
  }
  const slugs = dataOf(await client.list()).map((tour) => tour.slug);
  assert.equal(new Set(slugs).size, slugs.length);
});

test('every sample tour belongs to one of the listed services', async () => {
  const client = make();
  const slugs = new Set(dataOf(await client.listServices()).map((service) => service.slug));
  for (const tour of dataOf(await client.list())) assert.ok(slugs.has(tour.categorySlug));
});

test('sample data cannot store a photo, and says so', async () => {
  const file = new File(['x'], 'photo.png', { type: 'image/png' });
  assert.deepEqual(await make().uploadImage(file), {
    ok: false,
    error: 'refused',
    reason: 'upload_unavailable',
  });
});

test('a tour without a priced package on sale cannot be shown, and stays hidden', async () => {
  const client = make();
  const created = dataOf(await client.create(request));
  assert.deepEqual(await client.update(created.id, { status: 'published' }), {
    ok: false,
    error: 'refused',
    reason: 'no_priced_package',
  });
  assert.equal(dataOf(await client.get(created.id)).status, 'hidden');
});

test('a tour whose only package is off sale cannot be shown', async () => {
  const { client, first } = await withTours();
  await client.update(first.id, { status: 'hidden' });
  for (const variant of first.variants) {
    await client.updateVariant(first.id, variant.id, { isActive: false });
  }
  const result = await client.update(first.id, { status: 'published' });
  assert.equal(result.ok, false);
});

test('a published tour keeps its last priced package on sale', async () => {
  const { client, first } = await withTours();
  const [only, ...others] = first.variants;
  assert.ok(only);
  for (const variant of others) {
    await client.updateVariant(first.id, variant.id, { isActive: false });
  }
  assert.deepEqual(await client.updateVariant(first.id, only.id, { isActive: false }), {
    ok: false,
    error: 'refused',
    reason: 'no_priced_package',
  });
  assert.equal(dataOf(await client.get(first.id)).variants[0]?.isActive, true);
});
