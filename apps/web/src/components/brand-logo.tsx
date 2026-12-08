import { useId } from 'react';
import { cn } from '@/lib/cn';

/** The safeAdventures mark: a desert sun over two dunes. Same drawing as app/icon.svg. */
export function BrandMark({ className }: { className?: string }) {
  // Header and footer both draw the mark, so each copy needs its own SVG ids.
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn('h-9 w-9 shrink-0', className)}>
      <defs>
        <clipPath id={`${id}-tile`}>
          <rect width="64" height="64" rx="14" />
        </clipPath>
        <linearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e6cf9a" />
          <stop offset="1" stopColor="#c9a24d" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}-tile)`}>
        <rect width="64" height="64" fill="#171614" />
        <circle cx="32" cy="29" r="11" fill={`url(#${id}-sun)`} />
        <path d="M0 44C13 35 25 34 37 40c8 4 16 4 27-2v26H0z" fill="#7d5d1f" />
        <path d="M0 53c15-8 29-7 41-1 8 4 15 3 23-1v13H0z" fill="#c9a24d" />
      </g>
    </svg>
  );
}

/** Mark plus wordmark, used in the header and footer. */
export function BrandLogo({ className, tagline }: { className?: string; tagline?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <BrandMark />
      <span className="leading-none">
        <span className="block font-display text-2xl tracking-tight">
          safe<span className="italic text-gold">Adventures</span>
        </span>
        {tagline ? (
          <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.2em] opacity-60">
            {tagline}
          </span>
        ) : null}
      </span>
    </span>
  );
}
