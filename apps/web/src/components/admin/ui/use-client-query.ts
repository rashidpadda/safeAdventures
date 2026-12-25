'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientResult } from '@/lib/admin-api/client-result';
import { nextQueryState, type QueryState } from './query-state';
import { useSignInRedirect } from './use-sign-in-redirect';

export type { QueryState };

/**
 * Reads from a data client. It reads again when `key` changes, keeping the last answer on screen
 * until the new one arrives, and ignores answers that arrive too late.
 */
export function useClientQuery<Data>(key: string, load: () => Promise<ClientResult<Data>>) {
  const [state, setState] = useState<QueryState<Data>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  // The attempt the answer on screen belongs to; behind `attempt` while a read is under way.
  const [answered, setAnswered] = useState(0);
  const latest = useRef(load);
  latest.current = load;
  const shownKey = useRef<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void latest.current().then((result) => {
      if (!isCurrent) return;
      const isReread = shownKey.current === key;
      if (result.ok) shownKey.current = key;
      setState((current) => nextQueryState(current, result, isReread));
      setAnswered(attempt);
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
  const isStale = state.status === 'ready' && state.isStale === true;
  return { state, isStale, isReading: answered !== attempt, reload, refresh };
}
