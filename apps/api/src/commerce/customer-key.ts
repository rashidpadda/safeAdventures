import { createHmac } from 'crypto';

/**
 * A customer's opaque id (ADR 11): an HMAC of the lower-cased email, so addresses never appear in
 * URLs and nobody without the secret can tell which id belongs to an address.
 */
export function customerKey(email: string, secret: string): string {
  return createHmac('sha256', secret).update(email.trim().toLowerCase()).digest('hex');
}
