import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { photoSrc } from '@/lib/media';
import { WhatsAppLink } from '@/components/site-settings';
import { Button } from '@/components/ui/button';

/** Closing band: photo, one headline and two actions (no form on home). */
export function LandingCta() {
  const t = useTranslations('home.cta');
  return (
    <section
      id="book"
      aria-labelledby="cta-title"
      className="relative overflow-hidden bg-ink-deep text-center text-white"
    >
      <Image
        src={photoSrc('sunrise-dunes')}
        alt=""
        fill
        sizes="100vw"
        className="object-cover object-[50%_60%]"
      />
      <div aria-hidden className="absolute inset-0 bg-ink-deep/70" />
      <div className="relative mx-auto max-w-[1320px] px-5 pb-16 pt-[84px] sm:px-10 sm:py-[140px]">
        <h2
          id="cta-title"
          className="mx-auto max-w-[900px] text-[34px] font-extrabold leading-[1.15] tracking-[-0.03em] [text-wrap:balance] sm:text-5xl lg:text-[54px]"
        >
          {t('title')}
        </h2>
        <p className="mx-auto mt-[18px] max-w-[520px] text-[15px] leading-[1.7] text-white/90 sm:mt-6 sm:text-lg">
          {t('lead')}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:mt-11 sm:flex-row sm:justify-center sm:gap-3.5">
          <Button asChild variant="light" size="lg">
            <a href="#packages">{t('check')}</a>
          </Button>
          <Button asChild variant="whatsapp" size="lg">
            <WhatsAppLink>
              <MessageCircle className="h-5 w-5" aria-hidden />
              {t('whatsapp')}
            </WhatsAppLink>
          </Button>
        </div>
      </div>
    </section>
  );
}
