'use client';

import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/cn';

/** Section kicker, uppercase poster title and optional lead, revealed on scroll. */
export function SectionHeading({
  kicker,
  title,
  lead,
  dark = false,
  light = false,
  center = false,
  id,
}: {
  kicker?: string;
  title: string;
  lead?: string;
  dark?: boolean;
  /** On a white background: deeper gold and dark grey text for contrast. */
  light?: boolean;
  center?: boolean;
  id?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={cn('max-w-3xl', center && 'mx-auto text-center')}
      initial={reduce ? false : { opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {kicker ? (
        <p
          className={cn(
            'font-kufi text-sm font-semibold uppercase tracking-[0.3em]',
            dark ? 'text-desert-gold' : 'text-gold-dark',
          )}
        >
          {kicker}
        </p>
      ) : null}
      <h2
        id={id}
        className={cn(
          'mt-2 font-display text-4xl uppercase leading-[0.95] md:text-6xl',
          dark ? 'text-gold-metal' : 'text-gold-ink',
        )}
      >
        {title}
      </h2>
      <span
        aria-hidden
        className={cn(
          'mt-4 block h-1 w-24 rounded-full bg-[linear-gradient(90deg,var(--ember),var(--sunset),var(--desert-gold))]',
          center && 'mx-auto',
        )}
      />
      {lead ? (
        <p
          className={cn(
            'mt-4 text-lg',
            light ? 'text-neutral-600' : dark ? 'text-white/75' : 'text-ink-muted',
          )}
        >
          {lead}
        </p>
      ) : null}
    </motion.div>
  );
}
