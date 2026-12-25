'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from './ui/button';

export function CookieBanner() {
  const t = useTranslations('consent');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setOpen(!document.cookie.includes('sa_consent=1'));
  }, []);

  // Publish the banner height so the floating WhatsApp button stacks above it, never under it.
  useEffect(() => {
    const root = document.documentElement;
    const node = ref.current;
    if (!open || !node) {
      root.style.removeProperty('--banner-h');
      return;
    }
    const publish = () => root.style.setProperty('--banner-h', `${node.offsetHeight + 12}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--banner-h');
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      ref={ref}
      role="region"
      aria-label={t('accept')}
      className="fixed inset-x-3 z-50 mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:gap-5"
      style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <p className="text-sm leading-relaxed text-ink">{t('body')}</p>
      <Button
        variant="dark"
        className="w-full shrink-0 sm:ms-auto sm:w-auto"
        onClick={() => {
          document.cookie = 'sa_consent=1;path=/;max-age=31536000;samesite=lax';
          setOpen(false);
        }}
      >
        {t('accept')}
      </Button>
    </div>
  );
}
