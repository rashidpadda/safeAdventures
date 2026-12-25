import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MESSAGE_MAX,
  buildContactMessage,
  foldedLines,
  validateContact,
  type ContactValues,
} from './contact-message.ts';

const base: ContactValues = {
  topic: 'change',
  name: 'Sophie Martin',
  email: 'sophie@example.com',
  phone: '',
  safariDate: '',
  message: 'Can we move our safari to Saturday?',
  replyOnWhatsApp: false,
};

test('the body is the text, a blank line and the labelled lines', () => {
  assert.equal(
    buildContactMessage({ ...base, safariDate: '2027-01-09', replyOnWhatsApp: true }),
    'Can we move our safari to Saturday?\n\nTopic: Change or cancel\nSafari date: 2027-01-09\nReply on WhatsApp: yes',
  );
});

test('only the lines that apply are added: topic always, date and WhatsApp when given', () => {
  assert.deepEqual(foldedLines(base), ['Topic: Change or cancel']);
  assert.deepEqual(foldedLines({ ...base, topic: 'group', safariDate: 'soon' }), [
    'Topic: Group or company trip',
  ]);
  assert.deepEqual(foldedLines({ ...base, topic: 'booking', replyOnWhatsApp: true }), [
    'Topic: New booking',
    'Reply on WhatsApp: yes',
  ]);
});

test('every topic has its desk label', () => {
  assert.ok(buildContactMessage({ ...base, topic: 'other' }).includes('Topic: Something else'));
  assert.ok(buildContactMessage({ ...base, topic: 'booking' }).includes('Topic: New booking'));
});

test('a long text is shortened so the whole body stays within the limit and the lines survive', () => {
  const body = buildContactMessage({ ...base, message: 'x'.repeat(5000), replyOnWhatsApp: true });
  assert.ok(body.length <= MESSAGE_MAX);
  assert.ok(body.endsWith('Reply on WhatsApp: yes'));
});

test('the visitor text is trimmed', () => {
  assert.ok(
    buildContactMessage({ ...base, message: '   hello there friend   ' }).startsWith(
      'hello there friend\n\n',
    ),
  );
});

test('validation: required, short name, email, short and long message, in page order', () => {
  assert.deepEqual(validateContact({ ...base, name: '', email: '', message: '' }), [
    { field: 'name', code: 'required' },
    { field: 'email', code: 'required' },
    { field: 'message', code: 'required' },
  ]);
  assert.deepEqual(validateContact({ ...base, name: 'S' }), [{ field: 'name', code: 'short' }]);
  assert.deepEqual(validateContact({ ...base, email: 'nope' }), [
    { field: 'email', code: 'email' },
  ]);
  assert.deepEqual(validateContact({ ...base, message: 'too short' }), [
    { field: 'message', code: 'short' },
  ]);
  assert.deepEqual(validateContact({ ...base, message: 'x'.repeat(2000) }), [
    { field: 'message', code: 'long' },
  ]);
  assert.deepEqual(validateContact(base), []);
});

test('the minimum is checked on the visitor text, not on the labelled lines', () => {
  assert.deepEqual(validateContact({ ...base, message: 'hi', replyOnWhatsApp: true }), [
    { field: 'message', code: 'short' },
  ]);
});
