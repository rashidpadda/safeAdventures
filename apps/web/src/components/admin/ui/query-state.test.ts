import assert from 'node:assert/strict';
import { test } from 'node:test';
import { failed, succeeded } from '../../../lib/admin-api/client-result.ts';
import { nextQueryState } from './query-state.ts';

const shown = { status: 'ready', data: 'old' } as const;

test('a failed re-read of what is on screen keeps it, so nothing typed is lost', () => {
  // Kept, and marked, so the screen can say it may be out of date.
  assert.deepEqual(nextQueryState(shown, failed('unknown'), true), { ...shown, isStale: true });
  assert.deepEqual(nextQueryState(shown, failed('notFound'), true), {
    status: 'error',
    error: 'notFound',
  });
});

test('another record, a first read or an ended session show what happened', () => {
  const error = { status: 'error', error: 'unknown' };
  assert.deepEqual(nextQueryState(shown, failed('unknown'), false), error);
  assert.deepEqual(nextQueryState({ status: 'loading' }, failed('unknown'), true), error);
  assert.deepEqual(nextQueryState(shown, failed('signedOut'), true), {
    status: 'error',
    error: 'signedOut',
  });
});

test('an answer replaces what was shown', () => {
  assert.deepEqual(nextQueryState(shown, succeeded('new'), true), { status: 'ready', data: 'new' });
});
