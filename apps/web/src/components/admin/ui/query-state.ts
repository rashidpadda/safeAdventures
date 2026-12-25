/** What a screen shows after a read. Pure, so it is tested without React. */
import type { ClientError, ClientResult } from '../../../lib/admin-api/client-result.ts';

export type QueryState<Data> =
  | { status: 'loading' }
  /** `isStale`: reading it again failed, so this may be out of date. */
  | { status: 'ready'; data: Data; isStale?: boolean }
  | { status: 'error'; error: ClientError };

/**
 * `isReread`: the same record is being read again after a change. A passing failure then keeps what
 * is on screen, with anything typed on it; a record that is gone or a session that ended does not.
 */
export function nextQueryState<Data>(
  current: QueryState<Data>,
  result: ClientResult<Data>,
  isReread: boolean,
): QueryState<Data> {
  if (result.ok) return { status: 'ready', data: result.data };
  const isPassing = result.error === 'unknown' || result.error === 'refused';
  if (isReread && isPassing && current.status === 'ready') return { ...current, isStale: true };
  return { status: 'error', error: result.error };
}
