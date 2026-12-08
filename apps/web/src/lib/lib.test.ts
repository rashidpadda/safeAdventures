import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cn } from './cn.ts';
import { text } from './locale.ts';

describe('locale text (TC-02)', () => {
  const title = { en: 'Golden Hour dune safari', ar: 'سفاري الكثبان في الساعة الذهبية' };

  it('picks Arabic on /ar and English otherwise', () => {
    assert.equal(text(title, 'ar'), title.ar);
    assert.equal(text(title, 'en'), title.en);
    assert.equal(text(title, 'fr'), title.en);
  });

  it('returns an empty string for missing content', () => {
    assert.equal(text(undefined, 'ar'), '');
  });
});

describe('cn', () => {
  it('merges conflicting Tailwind classes, last wins', () => {
    assert.equal(cn('px-2 py-1', false && 'hidden', 'px-4'), 'py-1 px-4');
  });
});
