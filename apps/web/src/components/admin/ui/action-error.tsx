import { Link } from '@/i18n/routing';
import type { ClientError } from '@/lib/admin-api/client-result';
import { kitStrings } from './strings';

/**
 * Why a change failed, for inside an alert. A session that ended gets a way back in that leaves
 * this page, and what was typed on it, where it is.
 */
export function ActionError({ error, message }: { error: ClientError | null; message?: string }) {
  return (
    <>
      {message ?? (error ? kitStrings.actionErrors[error] : null)}
      {error === 'signedOut' ? (
        <>
          {' '}
          <Link
            href="/login?next=%2Fadmin"
            target="_blank"
            rel="noopener"
            className="font-bold underline"
          >
            {kitStrings.openSignIn}
          </Link>
        </>
      ) : null}
    </>
  );
}
