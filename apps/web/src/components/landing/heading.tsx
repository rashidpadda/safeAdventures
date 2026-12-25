import { cn } from '@/lib/cn';

/** Section eyebrow chip, h2 and optional lead, in the board style. */
export function SectionHeading({
  kicker,
  title,
  lead,
  dark = false,
  center = false,
  id,
}: {
  kicker?: string;
  title: string;
  lead?: string;
  /** On a dark (ink) background. */
  dark?: boolean;
  /** Legacy prop from the old design; ignored. */
  light?: boolean;
  center?: boolean;
  id?: string;
}) {
  return (
    <div className={cn('max-w-3xl', center && 'mx-auto text-center')}>
      {kicker ? (
        <span
          className={cn(
            'inline-flex items-center rounded-lg px-3 py-[7px] text-xs font-bold uppercase leading-none tracking-[0.06em] rtl:tracking-normal',
            dark ? 'bg-white/10 text-amber' : 'bg-peach text-terracotta-deep',
          )}
        >
          {kicker}
        </span>
      ) : null}
      <h2
        id={id}
        className={cn(
          'mt-4 text-[28px] font-bold leading-[1.15] tracking-[-0.022em] [text-wrap:balance] sm:text-4xl lg:text-[40px]',
          dark ? 'text-white' : 'text-ink',
        )}
      >
        {title}
      </h2>
      {lead ? (
        <p
          className={cn(
            'mt-3.5 text-[15px] leading-[1.7] sm:text-lg',
            dark ? 'text-white/75' : 'text-ink-muted',
          )}
        >
          {lead}
        </p>
      ) : null}
    </div>
  );
}
