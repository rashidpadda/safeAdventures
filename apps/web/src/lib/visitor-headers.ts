/** The address the platform saw: its own header, else the entry the nearest proxy appended. */
function visitorAddress(headers: Headers): string | undefined {
  const real = headers.get('x-real-ip')?.trim();
  return real || headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || undefined;
}

/**
 * Tells the API which visitor a proxied request is for, proving it with the shared secret. What the
 * visitor sent under these names is always dropped. Server only: the secret must not reach a bundle.
 */
export function setVisitorHeaders(headers: Headers, secret: string | undefined): void {
  headers.delete('x-client-ip');
  headers.delete('x-proxy-secret');
  const address = visitorAddress(headers);
  if (!secret || !address) return;
  headers.set('x-client-ip', address);
  headers.set('x-proxy-secret', secret);
}
