'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { Link, usePathname, useRouter } from '@/i18n/routing';
import { fetchStaffAccess, type StaffAccess } from '@/lib/admin-api/staff-access';
import { StaffContext } from './staff-context';
import { shellStrings } from './strings';

/**
 * Renders the admin only for staff. Signed-out visitors go to the login page and come back.
 * This is for the screen only: the API checks every request itself.
 */
export function AccessGate({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState<StaffAccess | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  const load = useCallback(() => {
    setAccess(null);
    void fetchStaffAccess().then(setAccess);
  }, []);
  useEffect(load, [load]);

  const isSignedOut = access?.status === 'signedOut';
  useEffect(() => {
    if (isSignedOut) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [isSignedOut, pathname, router]);

  if (access?.status === 'allowed') {
    return <StaffContext.Provider value={access.staff}>{children}</StaffContext.Provider>;
  }
  return (
    <div dir="ltr" lang="en" className="mx-auto max-w-xl px-4 py-16">
      {access?.status === 'noAccess' ? (
        <>
          <StatePanel kind="noPermission" />
          <Link
            href="/"
            className="mt-4 flex min-h-11 items-center justify-center font-bold text-terracotta-deep underline underline-offset-4"
          >
            {shellStrings.viewSite}
          </Link>
        </>
      ) : access?.status === 'error' ? (
        <StatePanel kind="error" onRetry={load} />
      ) : (
        <StatePanel kind="loading" />
      )}
    </div>
  );
}
