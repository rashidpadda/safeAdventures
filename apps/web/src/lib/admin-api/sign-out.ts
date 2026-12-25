import { ensureSession, signedOut } from '../session.ts';

/** Ends the session. False when the API could not be told, so the cookies are still valid. */
export async function signOut(): Promise<boolean> {
  try {
    // Renewed first, so the API can also revoke the refresh token.
    await ensureSession();
    const response = await fetch('/v1/auth/logout', { method: 'POST', credentials: 'include' });
    if (!response.ok) return false;
    signedOut();
    return true;
  } catch {
    return false;
  }
}
