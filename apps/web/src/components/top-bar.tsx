import { Check } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { SiteSettings } from '@safeadventures/shared';
import { pick } from '@/lib/site';

/**
 * Full-width ink strip above the header. Not sticky. Uses the CMS announcement when it is
 * enabled, otherwise the default reassurance copy (short on phones).
 */
export async function TopBar({
  announcement,
  locale,
}: {
  announcement: SiteSettings['announcement'];
  locale: string;
}) {
  const t = await getTranslations({ locale, namespace: 'topbar' });
  const custom = announcement.enabled ? pick(announcement.text, locale, '') : '';
  return (
    <div className="bg-ink text-mist">
      <p className="mx-auto flex min-h-[38px] max-w-[1320px] items-center justify-center gap-2.5 px-4 py-2 text-center text-xs font-semibold leading-snug sm:text-[13px]">
        <Check className="hidden h-4 w-4 shrink-0 text-mint sm:block" aria-hidden />
        {custom ? (
          <span>{custom}</span>
        ) : (
          <>
            <span className="sm:hidden">{t('freeShort')}</span>
            <span className="hidden sm:inline">{t('free')}</span>
          </>
        )}
      </p>
    </div>
  );
}
