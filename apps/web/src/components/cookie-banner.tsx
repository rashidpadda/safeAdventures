'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from './ui/button';

export function CookieBanner() {
  const t = useTranslations('consent');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(!document.cookie.includes('sa_consent=1'));
  }, []);
  if (!open) return null;
  return (
    <div className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-3xl flex-col gap-3 rounded-3xl border border-sand-300 bg-surface p-4 shadow-card sm:flex-row sm:items-center">
      <p className="text-sm text-ink">{t('body')}</p>
      <Button
        className="sm:ms-auto"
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
