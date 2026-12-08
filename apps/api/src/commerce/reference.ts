import { randomBytes } from 'crypto';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function token(length: number, prefix: string): string {
  const bytes = randomBytes(length);
  let value = prefix;
  for (const byte of bytes) value += alphabet[byte % alphabet.length];
  return value;
}

export function bookingReference(): string {
  return token(8, 'SA-');
}

export function voucherCode(): string {
  return token(10, 'V-');
}
