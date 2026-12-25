import assert from 'node:assert/strict';
import { test } from 'node:test';
import { failed, refused, succeeded } from '../../../../lib/admin-api/client-result.ts';
import { createTourFixtures } from '../../../../lib/admin-api/tours/fixtures.ts';
import { savePackages, settledIds } from './save-packages.ts';

const [tour] = createTourFixtures();
const [first, second] = tour?.variants ?? [];
assert.ok(tour && first && second);
const changes = [first, second].map((variant) => ({
  variant,
  request: { capacity: 9, updatedAt: variant.updatedAt },
}));

test('a package that fails stays unsaved, and the others still go', async () => {
  const sent: string[] = [];
  const outcome = await savePackages(
    {
      updateVariant: async (_productId, variantId) => {
        sent.push(variantId);
        return variantId === first.id ? failed('unknown') : succeeded({ ...second, capacity: 9 });
      },
    },
    tour.id,
    changes,
  );
  assert.deepEqual(sent, [first.id, second.id]);
  assert.deepEqual(outcome.failedIds, [first.id]);
  assert.deepEqual(
    outcome.saved.map((variant) => variant.id),
    [second.id],
  );
  assert.deepEqual(outcome.result, failed('unknown'));
});

test('when all are saved nothing is left and the result is a success', async () => {
  const outcome = await savePackages(
    { updateVariant: async () => succeeded(first) },
    tour.id,
    changes,
  );
  assert.deepEqual(outcome.failedIds, []);
  assert.equal(outcome.result.ok, true);
});

test('an edit that the latest read already holds is settled, not left waiting', () => {
  const variants = [{ id: 'same' }, { id: 'sent' }, { id: 'failed' }];
  const changes = [{ variant: { id: 'sent' } }, { variant: { id: 'failed' } }];
  assert.deepEqual(settledIds(variants, changes, ['failed']), ['same', 'sent']);
});

test('a refusal the screen can word keeps its name; any other is unconfirmed', async () => {
  for (const reason of ['version_conflict', 'below_taken'] as const) {
    const outcome = await savePackages(
      { updateVariant: async () => refused(reason) },
      tour.id,
      changes,
    );
    assert.deepEqual(outcome.result, refused(reason));
  }
});
