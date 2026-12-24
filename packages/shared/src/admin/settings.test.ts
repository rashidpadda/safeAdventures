import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import { businessSettingsSchema } from './settings';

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
