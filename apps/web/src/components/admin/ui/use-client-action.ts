'use client';

import { useCallback, useRef, useState } from 'react';
import { failed, type ClientError, type ClientResult } from '@/lib/admin-api/client-result';

/**
 * One change through a data client: it cannot be sent twice while in flight. A session that ended
 * is reported like any other error, not redirected: leaving would lose what was typed.
 */
export function useClientAction() {
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<ClientError | null>(null);
  const inFlight = useRef(false);

  /** Resolves to null when a change is already on its way. */
  const run = useCallback(
    async <Data, Reason extends string = never>(
      call: () => Promise<ClientResult<Data, Reason>>,
    ) => {
      if (inFlight.current) return null;
      inFlight.current = true;
      setBusy(true);
      setError(null);
      // A client should answer, not throw; if one does, the form must not stay stuck.
      const result = await call().catch(() => failed('unknown'));
      inFlight.current = false;
      setBusy(false);
      if (!result.ok) setError(result.error);
      return result;
    },
    [],
  );
  const reset = useCallback(() => setError(null), []);
  return { isBusy, error, run, reset };
}
