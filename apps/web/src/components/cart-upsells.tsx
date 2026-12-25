'use client';

import { formatMoney, type Localized } from '@safeadventures/shared';
import { Plus, Sparkles } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { text } from '@/lib/locale';
import { Button } from './ui/button';

export interface UpsellOffer {
  /** Cart line the add-on would join, and the add-on id. */
  itemId: string;
  addonId: string;
  name: Localized;
  priceMinor: number;
  perPax: boolean;
}

/**
 * "Make it even better": add-ons the booked products offer and the line does not have yet.
 * Adding one is a PATCH of the line with the add-on included (owner of the request: the cart).
 * Hidden by the cart behind NEXT_PUBLIC_CART_UPSELLS until the owner approves it (Q27); nothing
 * here knows a name or price from the board.
 */
export function CartUpsells({
  offers,
  busyKey,
  onAdd,
}: {
  offers: readonly UpsellOffer[];
  /** `${itemId}:${addonId}` of the offer being added. */
  busyKey: string | null;
  onAdd: (offer: UpsellOffer) => void;
}) {
  const t = useTranslations('cart.upsell');
  const locale = useLocale();
  if (!offers.length) return null;
  return (
    <section aria-labelledby="upsell-title" className="mt-10">
      <h2 id="upsell-title" className="text-2xl font-extrabold tracking-tight text-ink">
        {t('title')}
      </h2>
      <ul className="mt-4 grid gap-3 lg:grid-cols-3 lg:gap-4">
        {offers.map((offer) => {
          const key = `${offer.itemId}:${offer.addonId}`;
          return (
            <li
              key={key}
              className="flex items-center gap-4 rounded-2xl bg-surface p-4 shadow-card ring-1 ring-line lg:flex-col lg:items-stretch lg:gap-3"
            >
              <span
                aria-hidden
                className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-peach text-terracotta-deep"
              >
                <Sparkles className="h-6 w-6" strokeWidth={1.6} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold leading-snug text-ink">
                  {text(offer.name, locale)}
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  {formatMoney(offer.priceMinor, 'AED', locale)}
                  {offer.perPax ? ` · ${t('perGuest')}` : ''}
                </p>
              </div>
              <Button
                type="button"
                variant="soft"
                size="sm"
                disabled={busyKey === key}
                onClick={() => onAdd(offer)}
                aria-label={t('addLabel', { name: text(offer.name, locale) })}
              >
                <Plus className="h-4 w-4" aria-hidden />
                {t('add')}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
