import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSiteFixture } from '../../../../lib/admin-api/settings/fixtures.ts';
import { formOf, planSettingsSave, type SettingsEdits } from './settings-plan.ts';

const read = createSiteFixture();
const from = (edits: SettingsEdits) =>
  Object.fromEntries(
    Object.keys(edits).map((key) => [key, formOf(read)[key as keyof SettingsEdits]]),
  );
const plan = (edits: SettingsEdits, latest = read) => planSettingsSave(edits, from(edits), latest);

test('only what was typed is laid over the latest document', () => {
  const latest = {
    ...read,
    hero: { ...read.hero, title: { en: 'Theirs', ar: '' } },
    contact: { ...read.contact, phone: '+971 4 000 0000' },
  };
  const result = plan({ licenceNo: 'TEST-1', isPaused: true }, latest);
  assert.deepEqual(result.conflicts, []);
  assert.equal(result.document?.business.licenceNo, 'TEST-1');
  assert.equal(result.document?.business.bookingPause.isPaused, true);
  assert.equal(result.document?.contact.phone, '+971 4 000 0000');
  assert.equal(result.document?.hero.title.en, 'Theirs');
});

test('a box someone else changed is not overwritten, and the others are saved', () => {
  const latest = { ...read, business: { ...read.business, legalName: 'Their name' } };
  const result = plan({ legalName: 'My name', licenceNo: 'TEST-1' }, latest);
  assert.deepEqual(result.conflicts, ['legalName']);
  assert.deepEqual(result.sent, ['licenceNo']);
  assert.equal(result.document?.business.legalName, 'Their name');
});

test('a change already saved by someone else needs no write', () => {
  const latest = { ...read, business: { ...read.business, legalName: 'Same' } };
  const result = plan({ legalName: 'Same' }, latest);
  assert.equal(result.document, null);
  assert.deepEqual(result.sent, ['legalName']);
});

test('a wrong email or WhatsApp number is explained and nothing is sent', () => {
  const result = plan({ email: 'not an address', whatsapp: '+971 50', licenceNo: 'TEST-1' });
  assert.deepEqual(Object.keys(result.errors).sort(), ['email', 'whatsapp']);
  assert.equal(result.document, null);
  assert.deepEqual(result.sent, []);
});

test('typed text is trimmed when sent', () => {
  assert.equal(plan({ licenceNo: '  TEST-1 ' }).document?.business.licenceNo, 'TEST-1');
});
