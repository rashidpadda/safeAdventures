'use client';

import { useEffect, type RefObject } from 'react';

const GAP = 8;

/**
 * Scrolls the field being typed in out from under a bar that sticks to the bottom. CSS alone does
 * not: the field already counts as on screen when the bar appears or the keyboard opens.
 */
export function useKeepFocusClear(bar: RefObject<HTMLElement | null>, isShown: boolean) {
  useEffect(() => {
    const element = bar.current;
    if (!isShown || !element) return;
    const clear = () => {
      const focused = document.activeElement;
      if (!focused?.matches('input, textarea, select')) return;
      // With what sits under the box: its note or error.
      const field = (focused.parentElement ?? focused).getBoundingClientRect();
      const hidden = field.bottom + GAP - element.getBoundingClientRect().top;
      // A field taller than the space left keeps its top in view instead.
      const distance = Math.min(hidden, field.top - GAP);
      if (distance > 0) window.scrollBy(0, distance);
    };
    let frame = requestAnimationFrame(clear);
    const soon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(clear);
    };
    const events = ['focusin', 'input'] as const;
    events.forEach((name) => document.addEventListener(name, soon));
    window.addEventListener('resize', soon);
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((name) => document.removeEventListener(name, soon));
      window.removeEventListener('resize', soon);
    };
  }, [bar, isShown]);
}
