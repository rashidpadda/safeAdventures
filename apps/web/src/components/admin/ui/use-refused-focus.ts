'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** After a refused submit, focuses the first box marked `aria-invalid` inside the returned ref. */
export function useRefusedFocus<Container extends HTMLElement>() {
  const container = useRef<Container>(null);
  const [refusals, setRefusals] = useState(0);
  useEffect(() => {
    if (refusals === 0) return;
    container.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [refusals]);
  const refuse = useCallback(() => setRefusals((count) => count + 1), []);
  return { container, refuse };
}
