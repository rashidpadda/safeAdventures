'use client';

import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { WhatsAppLink } from '../site-settings';
import { useReducedMotionPref } from './device';

/** Drifting sand grains on a canvas. Stops when off screen or with reduced motion. */
export function SandParticles({
  className,
  density = 70,
}: {
  className?: string;
  density?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotionPref();
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reduce) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;
    const count = window.innerWidth < 768 ? Math.round(density / 2) : density;
    const grains = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.8 + 0.4,
      vx: Math.random() * 0.0009 + 0.0003,
      vy: (Math.random() - 0.5) * 0.0004,
      a: Math.random() * 0.5 + 0.25,
    }));
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    let frame = 0;
    let running = false;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (const g of grains) {
        g.x += g.vx;
        g.y += g.vy + Math.sin(g.x * 12) * 0.0002;
        if (g.x > 1.02) g.x = -0.02;
        if (g.y > 1.02) g.y = -0.02;
        if (g.y < -0.02) g.y = 1.02;
        ctx.beginPath();
        // Royal gold and champagne grains with a faint golden glow.
        ctx.fillStyle = g.r > 1.2 ? `rgba(212, 175, 55, ${g.a})` : `rgba(243, 229, 171, ${g.a})`;
        ctx.shadowColor = 'rgba(212, 175, 55, 0.8)';
        ctx.shadowBlur = 6;
        ctx.arc(g.x * width, g.y * height, g.r, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && !running) {
        running = true;
        frame = requestAnimationFrame(draw);
      } else if (!entry?.isIntersecting && running) {
        running = false;
        cancelAnimationFrame(frame);
      }
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [reduce, density]);
  return (
    <canvas
      ref={ref}
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 h-full w-full', className)}
    />
  );
}

/**
 * First-visit preloader: a sun rises over a dune while an hourglass fills to 100%.
 * Shown once per browser session, and skipped with reduced motion.
 */
export function Preloader() {
  const t = useTranslations('landing');
  const [progress, setProgress] = useState(0);
  const [state, setState] = useState<'hidden' | 'showing' | 'leaving'>('hidden');
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || sessionStorage.getItem('sa_loaded')) return;
    sessionStorage.setItem('sa_loaded', '1');
    setState('showing');
    const start = performance.now();
    let loaded = document.readyState === 'complete';
    const onLoad = () => {
      loaded = true;
    };
    window.addEventListener('load', onLoad);
    let frame = 0;
    const tick = (now: number) => {
      // Fill to 90% over ~1.2s, then finish once the page has loaded (max ~2.4s in total).
      const elapsed = now - start;
      const target = loaded || elapsed > 2400 ? 100 : Math.min(90, (elapsed / 1200) * 90);
      setProgress((current) => {
        const next = current + (target - current) * 0.12;
        return next > 99.5 ? 100 : next;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('load', onLoad);
    };
  }, []);
  useEffect(() => {
    if (state === 'showing' && progress >= 100) {
      const leave = setTimeout(() => setState('leaving'), 250);
      const done = setTimeout(() => setState('hidden'), 950);
      return () => {
        clearTimeout(leave);
        clearTimeout(done);
      };
    }
  }, [progress, state]);
  if (state === 'hidden') return null;
  const pct = Math.round(progress);
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-[linear-gradient(180deg,#0a0a0a_0%,#1c1708_55%,#9c7a1e_100%)] text-white transition-opacity duration-700',
        state === 'leaving' && 'pointer-events-none opacity-0',
      )}
    >
      {/* Sun rising behind the dune. */}
      <div
        aria-hidden
        className="absolute left-1/2 h-48 w-48 -translate-x-1/2 rounded-full"
        style={{
          bottom: `${8 + progress * 0.28}%`,
          background: 'radial-gradient(circle, #f3e5ab 0%, #e9cf7a 45%, #d4af37 100%)',
          boxShadow: '0 0 120px 40px rgba(212, 175, 55, 0.45)',
        }}
      />
      <svg
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[38%] w-full"
        viewBox="0 0 1440 400"
        preserveAspectRatio="none"
      >
        <path
          d="M0 220 C 240 120 420 140 640 210 S 1060 300 1440 170 L1440 400 L0 400 Z"
          fill="#0a0a0a"
        />
        <path
          d="M0 300 C 300 240 520 260 760 310 S 1180 360 1440 290 L1440 400 L0 400 Z"
          fill="#0f0806"
        />
      </svg>
      <div className="relative flex flex-col items-center gap-5">
        <Hourglass fill={progress / 100} />
        <p className="font-poster text-3xl tracking-[0.18em] text-desert-gold">{pct}%</p>
        <p className="font-display text-lg uppercase tracking-[0.3em] text-dune">
          {t('preloader')}
        </p>
      </div>
    </div>
  );
}

function Hourglass({ fill: raw }: { fill: number }) {
  // Sand leaves the top bulb and fills the bottom one.
  const fill = Math.min(1, Math.max(0, raw));
  const top = 46 * (1 - fill);
  const bottom = 46 * fill;
  return (
    <svg aria-hidden width="64" height="96" viewBox="0 0 64 120">
      <defs>
        <clipPath id="hg-top">
          <path d="M8 8 H56 C56 36 36 48 32 58 C28 48 8 36 8 8 Z" />
        </clipPath>
        <clipPath id="hg-bottom">
          <path d="M8 112 H56 C56 84 36 72 32 62 C28 72 8 84 8 112 Z" />
        </clipPath>
      </defs>
      <rect x="4" y="2" width="56" height="6" rx="3" fill="#e9cf7a" />
      <rect x="4" y="112" width="56" height="6" rx="3" fill="#e9cf7a" />
      <rect clipPath="url(#hg-top)" x="0" y={58 - top} width="64" height={top} fill="#f3e5ab" />
      <rect
        clipPath="url(#hg-bottom)"
        x="0"
        y={112 - bottom}
        width="64"
        height={bottom}
        fill="#f3e5ab"
      />
      {fill < 1 ? <rect x="31" y="56" width="2" height="54" fill="#f3e5ab" opacity="0.8" /> : null}
      <path
        d="M8 8 H56 C56 36 36 48 32 60 C36 72 56 84 56 112 H8 C8 84 28 72 32 60 C28 48 8 36 8 8 Z"
        fill="none"
        stroke="#e9cf7a"
        strokeWidth="2.5"
      />
    </svg>
  );
}

/**
 * WhatsApp button fixed to the bottom end corner of every page. Sits above the cookie banner
 * (`--banner-h`) and the iOS home indicator, and hides on phones when a page shows a sticky book
 * bar (the page sets `data-book-bar` on <body>).
 */
export function FloatingWhatsApp() {
  const t = useTranslations('landing.nav');
  return (
    <WhatsAppLink
      aria-label={t('whatsappFloat')}
      className="group fixed end-4 z-50 grid h-14 w-14 place-items-center rounded-full bg-whatsapp text-whatsapp-ink shadow-[0_10px_30px_-6px_rgba(37,211,102,0.7)] transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink [[data-book-bar]_&]:max-lg:hidden"
      style={{
        bottom: 'calc(1rem + var(--banner-h, 0px) + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <MessageCircle className="relative h-7 w-7" aria-hidden />
    </WhatsAppLink>
  );
}
