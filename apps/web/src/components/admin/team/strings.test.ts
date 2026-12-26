import assert from 'node:assert/strict';
import { test } from 'node:test';
import { teamStrings } from './strings.ts';

test('a taken email is said to have an account: it may be a customer’s, not a member’s', () => {
  assert.equal(teamStrings.refusals.email_taken, 'This address already has an account.');
});
