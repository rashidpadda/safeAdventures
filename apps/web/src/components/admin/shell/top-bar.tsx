'use client';

import { ExternalLink, LogOut } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { confirmLeave } from '@/components/admin/ui/leave-guard';
import { Link, useRouter } from '@/i18n/routing';
import { signOut } from '@/lib/admin-api/sign-out';
import { shellStrings } from './strings';

/** Icon only on phones; the words stay available to screen readers. */
const ACTION =
  'inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-line-strong px-3 text-sm font-bold text-ink hover:border-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-ink sm:px-4';

/** White bar above every admin screen. `start` holds the menu button on narrow screens. */
export function TopBar({ staffName, start }: { staffName: string; start?: ReactNode }) {
  const router = useRouter();
  const [hasFailed, setFailed] = useState(false);
  const initials = staffName
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');

  async function handleSignOut() {
    if (!confirmLeave()) return;
    setFailed(false);
    if (await signOut()) router.push('/');
    else setFailed(true);
  }

  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-3 lg:px-10">
      {start}
      <div className="ms-auto flex items-center gap-2 sm:gap-3">
        <Link href="/" className={ACTION}>
          <ExternalLink className="h-4 w-4" aria-hidden />
          <span className="sr-only sm:not-sr-only">{shellStrings.viewSite}</span>
        </Link>
        <button type="button" className={ACTION} onClick={() => void handleSignOut()}>
          <LogOut className="h-4 w-4" aria-hidden />
          <span className="sr-only sm:not-sr-only">{shellStrings.signOut}</span>
        </button>
        <span
          aria-hidden
          className="grid h-10 w-10 place-items-center rounded-full bg-peach text-[13.5px] font-extrabold text-terracotta-deep"
        >
          {initials}
        </span>
      </div>
      {hasFailed ? (
        <p role="alert" className="w-full text-end text-sm font-medium text-danger">
          {shellStrings.signOutFailed}
        </p>
      ) : null}
    </header>
  );
}
