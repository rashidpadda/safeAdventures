import { useId } from 'react';
import { cn } from '@/lib/cn';

/**
 * The safeAdventures mark: a striped sunset sun sinking behind a sharp dune ridge, in a gold ring.
 * Same drawing as app/icon.svg. Colours are inline so the mark never depends on generated CSS.
 */
export function BrandMark({ className }: { className?: string }) {
  // Header and footer both draw the mark, so each copy needs its own SVG ids.
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn('h-11 w-11 shrink-0', className)}>
      <defs>
        <radialGradient id={`${id}-sky`} cx="50%" cy="62%" r="65%">
          <stop offset="0" stopColor="#3a2f12" />
          <stop offset="0.6" stopColor="#1c1c1c" />
          <stop offset="1" stopColor="#0a0a0a" />
        </radialGradient>
        <linearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3e5ab" />
          <stop offset="0.45" stopColor="#e9cf7a" />
          <stop offset="0.8" stopColor="#d4af37" />
          <stop offset="1" stopColor="#9c7a1e" />
        </linearGradient>
        <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3e5ab" />
          <stop offset="0.5" stopColor="#e9cf7a" />
          <stop offset="1" stopColor="#d4af37" />
        </linearGradient>
        <clipPath id={`${id}-sunclip`}>
          <circle cx="32" cy="34" r="15" />
        </clipPath>
        <clipPath id={`${id}-disc`}>
          <circle cx="32" cy="32" r="28" />
        </clipPath>
      </defs>
      <circle cx="32" cy="32" r="31" fill="#0a0a0a" />
      <g clipPath={`url(#${id}-disc)`}>
        <rect width="64" height="64" fill={`url(#${id}-sky)`} />
        {/* Sun with retro horizon cuts. */}
        <circle cx="32" cy="34" r="15" fill={`url(#${id}-sun)`} />
        <g clipPath={`url(#${id}-sunclip)`}>
          <rect x="10" y="33" width="44" height="1.6" fill="#1c1c1c" />
          <rect x="10" y="37" width="44" height="2" fill="#1c1c1c" />
          <rect x="10" y="41.4" width="44" height="2.6" fill="#1c1c1c" />
        </g>
        {/* Back dune, then the sharp front ridge with its lit and shaded faces. */}
        <path d="M0 47 C10 42 18 41 26 44 C34 47 44 43 64 38 V64 H0Z" fill="#5c4813" />
        <path
          d="M0 64 V53 C9 50 17 46 25 42 C29 46 35 50 42 52 C50 54 57 53 64 51 V64Z"
          fill="#f3e5ab"
        />
        <path
          d="M25 42 C29 46 35 50 42 52 C50 54 57 53 64 51 V64 H36 C33 57 29 49 25 42Z"
          fill="#b8962e"
        />
        {/* Tyre track over the ridge. */}
        <path
          d="M6 62 C14 56 20 50 25 42"
          fill="none"
          stroke="#0a0a0a"
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeDasharray="1.6 1.6"
        />
      </g>
      <circle cx="32" cy="32" r="29" fill="none" stroke={`url(#${id}-ring)`} strokeWidth="2.2" />
      {/* Evening star. */}
      <path d="M47 13 l1 2.6 2.6 1 -2.6 1 -1 2.6 -1 -2.6 -2.6 -1 2.6 -1z" fill="#ffe6a8" />
    </svg>
  );
}

/** Mark plus wordmark, used in the header and footer (both on dark backgrounds). */
export function BrandLogo({ className, tagline }: { className?: string; tagline?: string }) {
  return (
    <span className={cn('group inline-flex items-center gap-3', className)} dir="ltr">
      <BrandMark className="transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-105" />
      <span className="leading-none">
        <span
          className="block font-display text-[1.65rem] uppercase leading-[0.9] tracking-wide"
          style={{ color: '#ffffff' }}
        >
          Safe
          <span
            className="ms-1"
            style={{
              backgroundImage: 'linear-gradient(90deg, #e9cf7a, #d4af37 60%, #9c7a1e)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            Adventures
          </span>
        </span>
        <span
          className="mt-1 block text-[9.5px] font-semibold uppercase tracking-[0.42em]"
          style={{ color: '#f3e5ab' }}
        >
          {tagline ?? 'Dubai Desert Safari'}
        </span>
      </span>
    </span>
  );
}
