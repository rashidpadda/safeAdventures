'use client';

import type { ReactNode } from 'react';
import { usePathname } from '@/i18n/routing';

/**
 * The storefront's `<main>`. The admin brings its own, around the screen only, so that its sidebar
 * and top bar stay outside the main landmark.
 */
export function ContentLandmark({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  return isAdmin ? <>{children}</> : <main id="content">{children}</main>;
}
