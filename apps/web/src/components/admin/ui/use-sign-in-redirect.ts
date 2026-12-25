'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from '@/i18n/routing';

/**
 * The one way the admin sends someone to sign in: to the login page, and back to the same
 * address (filters included) afterwards.
 */
export function useSignInRedirect(isSignedOut: boolean) {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!isSignedOut) return;
    const back = `${pathname}${window.location.search}`;
    router.replace(`/login?next=${encodeURIComponent(back)}`);
  }, [isSignedOut, pathname, router]);
}
