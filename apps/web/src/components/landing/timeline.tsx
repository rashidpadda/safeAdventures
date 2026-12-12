'use client';

import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import { Car } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { TIMELINE_STEPS } from '@/content/desert';
import { cn } from '@/lib/cn';
import { SectionHeading } from './heading';

/** A winding dune track drawn in a 200 × 1000 box. */
const PATH =
  'M100 0 C 180 80, 180 160, 100 220 S 20 360, 100 440 S 180 600, 100 660 S 20 820, 100 880 S 140 960, 100 1000';

export function LandingTimeline() {
  const t = useTranslations('landing.timeline');
  const ref = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const path = useRef<SVGPathElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: track, offset: ['start 70%', 'end 60%'] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  const drawn = useTransform(progress, (value) => (reduce ? 1 : value));
  const [pos, setPos] = useState({ x: 50, y: 0, active: 0 });

  // Afternoon blue, sunset orange, then night navy.
  const background = useTransform(
    scrollYProgress,
    [0, 0.45, 0.7, 1],
    ['#ffffff', '#fdf5e4', '#fbecd2', '#ffffff'],
  );

  const place = (value: number) => {
    const node = path.current;
    const box = track.current;
    if (!node || !box) return;
    const length = node.getTotalLength();
    const point = node.getPointAtLength(Math.max(0, Math.min(1, value)) * length);
    setPos({
      x: (point.x / 200) * 100,
      y: (point.y / 1000) * box.clientHeight,
      active: Math.min(TIMELINE_STEPS - 1, Math.floor(value * TIMELINE_STEPS)),
    });
  };
  useMotionValueEvent(progress, 'change', place);
  useEffect(() => place(reduce ? 1 : progress.get()), [reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.section
      ref={ref}
      aria-labelledby="timeline-title"
      style={{ backgroundColor: reduce ? '#ffffff' : background }}
      className="relative overflow-hidden py-24 text-ink"
    >
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.12),transparent_60%)]"
      />
      <div className="relative mx-auto max-w-5xl px-4">
        <SectionHeading center id="timeline-title" kicker={t('kicker')} title={t('title')} />
        <div ref={track} className="relative mt-16">
          <div className="pointer-events-none absolute inset-y-0 start-0 w-16 md:start-1/2 md:w-40 md:-translate-x-1/2 rtl:md:translate-x-1/2">
            <svg
              viewBox="0 0 200 1000"
              preserveAspectRatio="none"
              className="h-full w-full"
              aria-hidden
            >
              <path
                d={PATH}
                fill="none"
                stroke="rgba(138,109,26,0.2)"
                strokeWidth="6"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              <motion.path
                ref={path}
                d={PATH}
                fill="none"
                stroke="url(#tl-grad)"
                strokeWidth="6"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                style={{ pathLength: drawn }}
              />
              <defs>
                <linearGradient id="tl-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#e9cf7a" />
                  <stop offset="0.6" stopColor="#d4af37" />
                  <stop offset="1" stopColor="#9c7a1e" />
                </linearGradient>
              </defs>
            </svg>
            <span
              aria-hidden
              className="absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-desert-gold text-dusk shadow-glow"
              style={{ left: `${pos.x}%`, top: pos.y }}
            >
              <Car className="h-5 w-5" />
            </span>
          </div>
          <ol className="relative grid gap-10">
            {Array.from({ length: TIMELINE_STEPS }, (_, i) => {
              const right = i % 2 === 1;
              const done = i <= pos.active;
              return (
                <motion.li
                  key={i}
                  initial={reduce ? false : { opacity: 0, x: right ? 40 : -40 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: '-80px' }}
                  transition={{ duration: 0.6 }}
                  className={cn(
                    'ms-20 md:ms-0 md:w-[calc(50%-5rem)]',
                    right ? 'md:ms-auto' : 'md:text-end',
                  )}
                >
                  <div
                    className={cn(
                      'rounded-2xl border border-sand-300 bg-white p-5 shadow-card transition duration-500',
                      done ? 'border-desert-gold shadow-glow' : 'opacity-80',
                    )}
                  >
                    <p className="font-poster text-3xl text-gold-dark">{t(`steps.${i}.time`)}</p>
                    <p className="mt-1 text-lg font-semibold">{t(`steps.${i}.title`)}</p>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </div>
      </div>
    </motion.section>
  );
}
