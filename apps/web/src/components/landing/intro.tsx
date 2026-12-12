'use client';

import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ShieldCheck, Tent, Truck, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useRef } from 'react';
import { SectionHeading } from './heading';
import { flipIn, Reveal, RevealItem, Tilt } from './motion';

const CARDS = [
  { key: 'pickup', icon: Truck },
  { key: 'drivers', icon: ShieldCheck },
  { key: 'camp', icon: Tent },
  { key: 'groups', icon: Users },
] as const;

export function LandingIntro() {
  const t = useTranslations('landing.intro');
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['-12%', '12%']);
  return (
    <section
      id="intro"
      ref={ref}
      className="relative isolate overflow-hidden bg-dusk py-24 text-white md:py-32"
    >
      <motion.div aria-hidden style={{ y }} className="absolute inset-[-15%_0] -z-20">
        <Image
          src="/images/desert-footprints.jpg"
          alt=""
          fill
          sizes="100vw"
          className="object-cover"
        />
      </motion.div>
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(10,10,10,0.85)_0%,rgba(10,10,10,0.45)_30%,rgba(10,10,10,0.6)_100%)]"
      />
      <div className="mx-auto max-w-7xl px-4">
        <SectionHeading dark kicker={t('kicker')} title={t('title')} lead={t('body')} />
        <Reveal
          className="mt-14 grid gap-5 [perspective:1200px] sm:grid-cols-2 lg:grid-cols-4"
          stagger={0.12}
        >
          {CARDS.map(({ key, icon: Icon }) => (
            <RevealItem key={key} variants={flipIn}>
              <Tilt className="h-full">
                <div className="glass gold-hover group h-full rounded-3xl p-6 transition hover:shadow-glow">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[linear-gradient(135deg,var(--sunset),var(--desert-gold))] text-dusk shadow-glow transition group-hover:scale-110">
                    <Icon className="h-7 w-7" aria-hidden />
                  </span>
                  <h3 className="mt-5 font-display text-2xl uppercase leading-tight">
                    {t(`cards.${key}.title`)}
                  </h3>
                  <p className="mt-2 text-white/75">{t(`cards.${key}.body`)}</p>
                </div>
              </Tilt>
            </RevealItem>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
