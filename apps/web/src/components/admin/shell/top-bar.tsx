import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/routing';
import { shellStrings } from './strings';

/** White bar above every admin screen. `start` holds the menu button on narrow screens. */
export function TopBar({ staffName, start }: { staffName: string; start?: ReactNode }) {
  const initials = staffName
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
  return (
    <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3 lg:px-10">
      {start}
      <div className="ms-auto flex items-center gap-3">
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong px-4 text-sm font-bold text-ink hover:border-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-ink"
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          {shellStrings.viewSite}
        </Link>
        <span
          aria-hidden
          className="grid h-10 w-10 place-items-center rounded-full bg-peach text-[13.5px] font-extrabold text-terracotta-deep"
        >
          {initials}
        </span>
      </div>
    </header>
  );
}
