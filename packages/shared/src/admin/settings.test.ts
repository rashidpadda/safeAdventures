import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import { businessSettingsSchema, defaultBusinessSettings, siteSaveSchema } from './settings';

const text = { en: 'Sample', ar: 'عينة' };
const settings = {
  legalName: 'Test Company LLC',
  licenceNo: 'TEST-0001',
  dtcmNo: 'TEST-0002',
  taxRegistrationNo: '100000000000003',
  registeredAddress: text,
  supportHours: text,
  bookingPause: { isPaused: false, message: text },
};

test('the business settings are strict and may be empty until the owner fills them', () => {
  assertContract(businessSettingsSchema, settings);
  assert.ok(businessSettingsSchema.safeParse({ ...settings, legalName: '' }).success);
  assert.equal(
    businessSettingsSchema.safeParse({ ...settings, legalName: 'x'.repeat(201) }).success,
    false,
  );
});

test('a save that carries the business settings names the version it was read at', () => {
  const at = '2027-01-01T00:00:00.000Z';
  const accepts = (body: object) => siteSaveSchema.safeParse(body).success;
  assert.equal(accepts({ hero: {}, business: settings, updatedAt: at }), true);
  // The earlier forms send neither, and change only the rest of the document.
  assert.equal(accepts({ hero: {} }), true);
  assert.equal(accepts({ business: settings }), false);
  assert.equal(accepts({ business: { ...settings, extra: 1 }, updatedAt: at }), false);
});

test('business settings that were never saved are empty and not paused', () => {
  const blank = defaultBusinessSettings();
  assert.ok(businessSettingsSchema.safeParse(blank).success);
  assert.equal(blank.bookingPause.isPaused, false);
});
