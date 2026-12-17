import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buttonVariants } from './button-variants.ts';

test('primary is a terracotta fill with a white bold label', () => {
  const classes = buttonVariants({ variant: 'primary' });
  assert.match(classes, /bg-terracotta\b/);
  assert.match(classes, /text-white/);
  assert.match(classes, /font-bold/);
});

test('whatsapp uses the WhatsApp green and dark green text', () => {
  const classes = buttonVariants({ variant: 'whatsapp' });
  assert.match(classes, /bg-whatsapp\b/);
  assert.match(classes, /text-whatsapp-ink/);
});

test('every size meets the 44px tap target (h-11 or taller)', () => {
  for (const size of ['sm', 'md', 'lg'] as const) {
    const height = /\bh-(\d+)\b/.exec(buttonVariants({ size }))?.[1];
    assert.ok(Number(height) >= 11, `${size} has height class h-${height}`);
  }
});

test('legacy aliases cta and light still produce classes', () => {
  assert.match(buttonVariants({ variant: 'cta' }), /bg-terracotta/);
  assert.match(buttonVariants({ variant: 'light' }), /text-white/);
});

test('defaults to primary md', () => {
  assert.equal(buttonVariants(), buttonVariants({ variant: 'primary', size: 'md' }));
});
