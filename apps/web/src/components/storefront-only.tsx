'use client';

import type { ReactNode } from 'react';
import { usePathname } from '@/i18n/routing';

/** Hides the storefront's header, footer and overlays on the admin, which has its own layout. */
export function StorefrontOnly({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  return isAdmin ? null : <>{children}</>;
}
