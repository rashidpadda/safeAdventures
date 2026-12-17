import { cn } from '@/lib/cn';

/** The Safe Adventures mark: a terracotta disc with a dune ridge and a pale sun. Matches the boards. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={cn('h-11 w-11 shrink-0', className)}>
      <circle cx="32" cy="32" r="30" className="fill-terracotta" />
      <circle cx="44" cy="19" r="5" className="fill-peach" />
      <path
        d="M14 49c8-9 13-21 18-34 5 13 10 25 18 34"
        fill="none"
        className="stroke-white"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 39c7-3 15-3 22 0"
        fill="none"
        className="stroke-white"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

const SIZES = {
  sm: { mark: 'h-[34px] w-[34px]', name: 'text-sm', tag: 'text-[9px] tracking-[0.08em]' },
  md: { mark: 'h-11 w-11', name: 'text-lg', tag: 'text-[11px] tracking-[0.12em]' },
  lg: { mark: 'h-12 w-12', name: 'text-[17px]', tag: 'text-[10px] tracking-[0.08em]' },
} as const;

/**
 * Mark plus wordmark. `tone="dark"` is for light backgrounds (header), `tone="light"` for the
 * dark footer. The wordmark is Latin and always left-to-right, in both languages.
 */
export function BrandLogo({
  className,
  tagline = 'Dubai desert safari',
  tone = 'dark',
  size = 'md',
}: {
  className?: string;
  tagline?: string;
  tone?: 'light' | 'dark';
  size?: keyof typeof SIZES;
}) {
  const s = SIZES[size];
  return (
    <span className={cn('inline-flex items-center gap-3', className)} dir="ltr">
      <BrandMark className={s.mark} />
      <span className="flex flex-col gap-[5px] text-start">
        <span
          className={cn(
            'font-extrabold leading-none tracking-[-0.01em]',
            s.name,
            tone === 'light' ? 'text-white' : 'text-ink',
          )}
        >
          Safe Adventures
        </span>
        <span
          className={cn(
            'font-bold uppercase leading-none',
            s.tag,
            tone === 'light' ? 'text-amber' : size === 'sm' ? 'text-teal' : 'text-ink-muted',
          )}
        >
          {tagline}
        </span>
      </span>
    </span>
  );
}
