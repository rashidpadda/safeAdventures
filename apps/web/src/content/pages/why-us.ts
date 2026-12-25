import { HOME_PLACEHOLDERS } from '../home-placeholders';

export type Localized = { en: string; ar: string };

/** Tabs of the Why us section, in board order. `trade` is a link to /trade, not a topic page. */
export const WHY_US_TABS = ['safety', 'culture', 'nature', 'how-we-book', 'trade'] as const;
export type WhyUsTab = (typeof WHY_US_TABS)[number];

/** Topics that have a page of their own under /why-us/. */
export const WHY_US_TOPICS = ['safety', 'culture', 'nature', 'how-we-book'] as const;
export type WhyUsTopic = (typeof WHY_US_TOPICS)[number];

export function isWhyUsTopic(value: string): value is WhyUsTopic {
  return (WHY_US_TOPICS as readonly string[]).includes(value);
}

/** Old addresses that keep working: where each one goes (a path below the locale). */
export const WHY_US_REDIRECTS: Record<string, string> = {
  innovation: '/why-us/how-we-book',
  partners: '/trade',
};

/** The existing message key (namespace `why`) that holds each topic's text. */
export const WHY_US_BODY_KEY = {
  safety: 'safetyBody',
  culture: 'cultureBody',
  nature: 'natureBody',
  'how-we-book': 'innovationBody',
} as const satisfies Record<WhyUsTopic, string>;

/** Topic cards under the hero: every tab except the current one. */
export const WHY_US_CARD_ORDER: WhyUsTab[] = ['nature', 'culture', 'how-we-book', 'trade'];

/** Library photo for the Safety hero (resolved with `photoSrc`). */
export const WHY_US_HERO_PHOTO = 'dune-convoy';

/**
 * Stat strip of the Safety page. None of these figures is a verified fact: they are bracket
 * tokens rendered with `data-placeholder` (M2 method, Q3/Q25) until the owner supplies real,
 * provable values. Labels are in the `whyUs` messages.
 */
export const WHY_US_STATS = [
  { key: 'years', value: HOME_PLACEHOLDERS.years },
  { key: 'guests', value: HOME_PLACEHOLDERS.guests },
  { key: 'rating', value: HOME_PLACEHOLDERS.rating },
  { key: 'support', value: '[SUPPORT HOURS]' },
] as const;

export type SafetyIcon = 'lead' | 'firstAid' | 'checks' | 'drivers' | 'weather' | 'gps';

/**
 * TODO(owner), Q32, plan section 9b "Verify before release": every statement below is a safety or
 * operational CLAIM taken from the design board as starter copy. None is confirmed. Components
 * render each one with `data-placeholder` so the owner can confirm, change or remove it. Do not
 * ship these as plain copy.
 */
export const WHY_US_SAFETY_CLAIMS = {
  lead: {
    en: 'Every safari has a named lead, a checked car and a driver who knows the dunes. If the weather is wrong, we would rather move your trip than guess.',
    ar: 'لكل رحلة قائد معروف بالاسم، وسيارة مفحوصة، وسائق يعرف الكثبان. وإذا كان الطقس غير مناسب نفضّل تغيير موعد رحلتكم على المجازفة.',
  },
  rules: [
    {
      icon: 'lead',
      title: { en: 'A named trip lead', ar: 'قائد رحلة معروف بالاسم' },
      text: {
        en: 'Every convoy has one lead who counts guests before each move and keeps the group together.',
        ar: 'لكل قافلة قائد واحد يعدّ الضيوف قبل كل انطلاقة ويبقي المجموعة معاً.',
      },
    },
    {
      icon: 'firstAid',
      title: { en: 'First aid in every car', ar: 'إسعافات أولية في كل سيارة' },
      text: {
        en: 'Each 4x4 carries a first-aid kit, water and a fire extinguisher. Leads are first-aid trained.',
        ar: 'تحمل كل سيارة دفع رباعي حقيبة إسعافات أولية وماء وطفاية حريق. وقادة الرحلات مدرّبون على الإسعاف الأولي.',
      },
    },
    {
      icon: 'checks',
      title: { en: 'Cars checked every day', ar: 'فحص السيارات يومياً' },
      text: {
        en: 'Roll cages, seat belts, tyres and brakes are checked each morning and logged before pickup.',
        ar: 'تُفحص أقفاص الحماية وأحزمة الأمان والإطارات والفرامل كل صباح وتُسجَّل قبل الاستقبال.',
      },
    },
    {
      icon: 'drivers',
      title: { en: 'Drivers with 5+ years', ar: 'سائقون بخبرة أكثر من 5 سنوات' },
      text: {
        en: 'Our drivers hold a Dubai desert-driving permit and know these dunes by heart.',
        ar: 'يحمل سائقونا تصريح قيادة في صحراء دبي ويعرفون هذه الكثبان عن ظهر قلب.',
      },
    },
    {
      icon: 'weather',
      title: { en: 'We watch the weather', ar: 'نراقب الطقس' },
      text: {
        en: 'If wind or heat makes the dunes unsafe, we move your safari or refund you in full.',
        ar: 'إذا جعلت الرياح أو الحرارة الكثبان غير آمنة، ننقل رحلتكم أو نعيد إليكم المبلغ كاملاً.',
      },
    },
    {
      icon: 'gps',
      title: { en: 'Every car on GPS', ar: 'كل سيارة على نظام تتبع' },
      text: {
        en: 'Our office sees each car live, so help is minutes away if anything goes wrong.',
        ar: 'يرى مكتبنا كل سيارة مباشرةً، فتصل المساعدة خلال دقائق إذا حدث أي خطأ.',
      },
    },
  ] satisfies { icon: SafetyIcon; title: Localized; text: Localized }[],
  timeline: [
    {
      time: { en: '3:15 pm', ar: '3:15 م' },
      title: { en: 'Hotel pickup', ar: 'الاستقبال من الفندق' },
      text: {
        en: 'Your driver messages you 15 minutes before and checks seat belts for everyone.',
        ar: 'يراسلكم السائق قبل 15 دقيقة ويتأكد من أحزمة الأمان للجميع.',
      },
    },
    {
      time: { en: '4:00 pm', ar: '4:00 م' },
      title: { en: 'Safety briefing', ar: 'إرشادات السلامة' },
      text: {
        en: 'A short talk at the desert gate: what to expect, how to sit, when to say stop.',
        ar: 'حديث قصير عند بوابة الصحراء: ماذا تتوقعون، وكيف تجلسون، ومتى تطلبون التوقف.',
      },
    },
    {
      time: { en: '4:20 pm', ar: '4:20 م' },
      title: { en: 'Dune drive', ar: 'القيادة على الكثبان' },
      text: {
        en: 'Tyres are let down for grip. Want it gentler? Ask, and your driver slows down.',
        ar: 'يُخفَّض ضغط الإطارات لتحسين التماسك. تريدون قيادة أهدأ؟ اطلبوا وسيخفف السائق السرعة.',
      },
    },
    {
      time: { en: '6:00 pm', ar: '6:00 م' },
      title: { en: 'Camp and dinner', ar: 'المخيم والعشاء' },
      text: {
        en: 'Marked paths, lit walkways and staff on hand all evening.',
        ar: 'مسارات محددة وممرات مضاءة وفريق متواجد طوال المساء.',
      },
    },
    {
      time: { en: '9:30 pm', ar: '9:30 م' },
      title: { en: 'Back at your hotel', ar: 'العودة إلى الفندق' },
      text: {
        en: 'Same driver, same car, straight back to your door.',
        ar: 'السائق نفسه والسيارة نفسها، مباشرةً إلى باب فندقكم.',
      },
    },
  ] satisfies { time: Localized; title: Localized; text: Localized }[],
  notForEveryone: {
    lead: {
      en: 'Tell us when you book and we will suggest the camp-only or camel-ride option instead.',
      ar: 'أخبرونا عند الحجز وسنقترح عليكم خيار المخيم فقط أو ركوب الجمال بدلاً من ذلك.',
    },
    items: [
      { en: 'Pregnant guests', ar: 'الحوامل' },
      { en: 'Back or neck problems', ar: 'من يعانون مشاكل في الظهر أو الرقبة' },
      {
        en: 'Recent surgery or heart conditions',
        ar: 'من أجروا جراحة حديثة أو لديهم أمراض في القلب',
      },
      {
        en: 'Children under 3 on the dune drive',
        ar: 'الأطفال دون 3 سنوات في القيادة على الكثبان',
      },
    ] satisfies Localized[],
  },
} as const;
