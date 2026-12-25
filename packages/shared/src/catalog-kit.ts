import type { CancellationPolicy } from './cancellation';
import type { Localized } from './constants';
import type { PricedRule, PriceRule } from './pricing';
import type { SeedVariant } from './catalog';

/** Small builders shared by the catalog files. */
export const L = (en: string, ar: string): Localized => ({ en, ar });

export const ages = {
  adult: { min: 12, max: 99 },
  child: { min: 3, max: 11 },
  infant: { min: 0, max: 2 },
};

export const depot = {
  lat: 25.1865,
  lng: 55.2638,
  text: L('safeAdventures office, Business Bay, Dubai', 'مكتب سيف أدفنتشرز، الخليج التجاري، دبي'),
};

export const safety = [
  L(
    'A named lead counts every guest before each movement.',
    'يعد قائد الرحلة الضيوف بالاسم قبل كل انتقال.',
  ),
  L(
    'Vehicles are checked the morning of departure, including belts and water.',
    'تُفحص المركبات صباح المغادرة، بما في ذلك الأحزمة والماء.',
  ),
  L(
    'A first-aid kit and a charged phone stay with the lead.',
    'تبقى حقيبة إسعافات أولية وهاتف مشحون مع قائد الرحلة.',
  ),
];

export function moneyRule(
  paxType: PriceRule['paxType'],
  amountMinor: number,
  priority = 0,
  extra: Partial<PriceRule> = {},
): PricedRule {
  return { paxType, amountMinor, priority, ...extra };
}

export function sharedVariant(options: {
  slug: string;
  en: string;
  ar: string;
  adult: number;
  child: number;
  infant?: number;
  slots: string[];
  capacity?: number;
  cutoffMinutes?: number;
  minPax?: number;
  maxPax?: number;
  allowChild?: boolean;
  allowInfant?: boolean;
  weekend?: boolean;
}): SeedVariant {
  const rules = [
    moneyRule('adult', options.adult),
    moneyRule('child', options.child),
    moneyRule('infant', options.infant ?? 0),
  ];
  if (options.weekend) {
    rules.push(
      moneyRule('adult', Math.round((options.adult * 115) / 100), 5, { daysOfWeek: [5, 6] }),
      moneyRule('child', Math.round((options.child * 115) / 100), 5, { daysOfWeek: [5, 6] }),
    );
  }
  return {
    slug: options.slug,
    name: L(options.en, options.ar),
    kind: 'shared',
    minPax: options.minPax ?? 1,
    maxPax: options.maxPax ?? 6,
    allowChild: options.allowChild ?? true,
    allowInfant: options.allowInfant ?? true,
    ageRules: options.allowChild === false ? { ...ages, adult: { min: 16, max: 99 } } : ages,
    slots: options.slots,
    capacity: options.capacity ?? 12,
    cutoffMinutes: options.cutoffMinutes ?? 180,
    priceRules: rules,
  };
}

export function vehicleVariant(options: {
  slug: string;
  en: string;
  ar: string;
  kind: 'private' | 'vip';
  amountMinor: number;
  minPax: number;
  maxPax: number;
  slots: string[];
  capacity?: number;
}): SeedVariant {
  return {
    slug: options.slug,
    name: L(options.en, options.ar),
    kind: options.kind,
    minPax: options.minPax,
    maxPax: options.maxPax,
    allowChild: true,
    allowInfant: true,
    ageRules: ages,
    slots: options.slots,
    capacity: options.capacity ?? 4,
    cutoffMinutes: 240,
    priceRules: [moneyRule('vehicle', options.amountMinor)],
  };
}

export const freeDay: CancellationPolicy & { summary: Localized } = {
  kind: 'free_until_hours',
  hours: 24,
  summary: L(
    'Free cancellation until 24 hours before the start time.',
    'إلغاء مجاني حتى ٢٤ ساعة قبل موعد البداية.',
  ),
};

export const bringDesert = [
  L('Closed shoes with a heel strap.', 'حذاء مغلق بحزام للكعب.'),
  L('A light layer for the air-conditioned ride back.', 'طبقة خفيفة لطريق العودة في التكييف.'),
  L('Any personal medicine in its original pack.', 'أي دواء شخصي في علبته الأصلية.'),
  L('Sunglasses. We carry spare water.', 'نظارات شمس. نوفر ماء إضافياً.'),
];
