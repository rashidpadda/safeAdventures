import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  passwordAccepted,
  passwordChecks,
  passwordStrength,
  resetChecklist,
} from './password-strength.ts';

test('the server rule: 8+ characters with a letter and a digit', () => {
  assert.equal(passwordAccepted('abcdefg1'), true);
  assert.equal(passwordAccepted('abcdefgh'), false);
  assert.equal(passwordAccepted('12345678'), false);
  assert.equal(passwordAccepted('abc1'), false);
  assert.deepEqual(passwordChecks('abc'), { length: false, mix: false });
});

test('strength levels for the four-segment bar', () => {
  assert.deepEqual(passwordStrength(''), { level: 0, label: 'empty' });
  assert.deepEqual(passwordStrength('ab'), { level: 1, label: 'short' });
  assert.deepEqual(passwordStrength('abcdefghij'), { level: 2, label: 'weak' });
  assert.deepEqual(passwordStrength('ab1'), { level: 2, label: 'weak' });
  assert.deepEqual(passwordStrength('abcdefg1'), { level: 3, label: 'ok' });
  assert.deepEqual(passwordStrength('abcdefghijk1'), { level: 4, label: 'good' });
});

test('a long password without a digit is not "good"', () => {
  assert.equal(passwordStrength('abcdefghijklmnop').level, 2);
});

test('spaces and non-latin letters: a digit alone does not make a letter', () => {
  assert.equal(passwordAccepted('        1'), false);
  assert.equal(passwordAccepted('كلمةالسر12'), false);
});

test('reset checklist updates live and match needs a non-empty repeat', () => {
  assert.deepEqual(resetChecklist('', ''), { length: false, mix: false, match: false });
  assert.deepEqual(resetChecklist('abcdefg1', 'abcdefg'), {
    length: true,
    mix: true,
    match: false,
  });
  assert.deepEqual(resetChecklist('abcdefg1', 'abcdefg1'), {
    length: true,
    mix: true,
    match: true,
  });
});
