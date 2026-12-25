'use client';

import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { WhatsAppLink } from '../site-settings';

/**
 * WhatsApp button fixed to the bottom end corner of every page. Sits above the cookie banner
 * (`--banner-h`) and the iOS home indicator. Hidden on phones, where it covered content and the
 * header already has a WhatsApp button; also hidden below `lg` when a page shows a sticky book bar
 * (the page sets `data-book-bar` on <body>).
 */
export function FloatingWhatsApp() {
  const t = useTranslations('landing.nav');
  return (
    <WhatsAppLink
      aria-label={t('whatsappFloat')}
      className="group fixed end-4 z-50 grid h-14 w-14 place-items-center rounded-full bg-whatsapp text-whatsapp-ink shadow-[0_10px_30px_-6px_rgba(37,211,102,0.7)] transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink max-sm:hidden [[data-book-bar]_&]:max-lg:hidden"
      style={{
        bottom: 'calc(1rem + var(--banner-h, 0px) + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <MessageCircle className="relative h-7 w-7" aria-hidden />
    </WhatsAppLink>
  );
}
