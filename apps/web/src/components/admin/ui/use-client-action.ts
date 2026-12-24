'use client';

import { useCallback, useRef, useState } from 'react';
import type { ClientError, ClientResult } from '@/lib/admin-api/client-result';
import { useSignInRedirect } from './use-sign-in-redirect';

/**
 * One change through a data client: it cannot be sent twice while in flight, and a session that
 * ended goes to the login page.
 */
export function useClientAction() {
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<ClientError | null>(null);
  const inFlight = useRef(false);
  useSignInRedirect(error === 'signedOut');

  /** Resolves to null when a change is already on its way. */
  const run = useCallback(
    async <Data, Reason extends string = never>(
      call: () => Promise<ClientResult<Data, Reason>>,
    ) => {
      if (inFlight.current) return null;
      inFlight.current = true;
      setBusy(true);
      setError(null);
      const result = await call();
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
