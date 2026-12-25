import { createHash } from 'crypto';

/** How a token is stored: the database never holds one that works. */
export function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
