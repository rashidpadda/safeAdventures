'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientError, ClientResult } from '@/lib/admin-api/client-result';
import { useSignInRedirect } from './use-sign-in-redirect';

export type QueryState<Data> =
  { status: 'loading' } | { status: 'ready'; data: Data } | { status: 'error'; error: ClientError };

/**
 * Reads from a data client. It reads again when `key` changes, keeping the last answer on screen
 * until the new one arrives, and ignores answers that arrive too late.
 */
export function useClientQuery<Data>(key: string, load: () => Promise<ClientResult<Data>>) {
  const [state, setState] = useState<QueryState<Data>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(load);
  latest.current = load;

  useEffect(() => {
    let isCurrent = true;
    void latest.current().then((result) => {
      if (!isCurrent) return;
      setState(
        result.ok
          ? { status: 'ready', data: result.data }
          : { status: 'error', error: result.error },
      );
    });
    return () => {
      isCurrent = false;
    };
  }, [key, attempt]);

  useSignInRedirect(state.status === 'error' && state.error === 'signedOut');
  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((value) => value + 1);
  }, []);
  // Reads again after a change, without blanking what is on screen.
  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  return { state, reload, refresh };
}
