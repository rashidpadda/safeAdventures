import type { Localized } from './constants';

export interface SeedPost {
  slug: string;
  title: Localized;
  excerpt: Localized;
  body: Localized;
  category: Localized;
  publishedAt: string;
  relatedProductSlugs: string[];
}

export const seedPosts: SeedPost[] = [
  {
    slug: 'what-a-desert-briefing-covers',
    title: { en: 'What a desert briefing actually covers', ar: 'ماذا تغطي إحاطة الصحراء فعلاً' },
    excerpt: {
      en: 'The ten minutes before departure are the product, not a formality.',
      ar: 'الدقائق العشر قبل المغادرة هي المنتج، وليست إجراءً شكلياً.',
    },
    category: { en: 'Safety', ar: 'السلامة' },
    publishedAt: '2026-11-02',
    relatedProductSlugs: ['golden-hour-dune-safari'],
    body: {
      en: 'A safeAdventures briefing names the lead, counts the group, and shows the seat belt and the water. It also says what happens if you do not want the dune section: you ride the flat track, and nobody treats that as a problem. If a briefing skips the headcount, ask for it before the car moves.',
      ar: 'تسمي إحاطة سيف أدفنتشرز القائد، وتعد المجموعة، وتُظهر حزام الأمان والماء. وتوضح أيضاً ماذا يحدث إذا لم تريدوا مقطع الكثبان: تركبون المسار المستوي، ولا يعامل أحد ذلك كمشكلة. إذا تخطت الإحاطة العدّ، اطلبوه قبل أن تتحرك السيارة.',
    },
  },
  {
    slug: 'shared-or-private-safari',
    title: { en: 'Shared seat or private vehicle', ar: 'مقعد مشترك أو مركبة خاصة' },
    excerpt: {
      en: 'The private price is for the vehicle. The shared price is for the seat.',
      ar: 'سعر الخاص للمركبة. سعر المشترك للمقعد.',
    },
    category: { en: 'Planning', ar: 'التخطيط' },
    publishedAt: '2026-10-18',
    relatedProductSlugs: ['golden-hour-dune-safari', 'private-majlis-camp'],
    body: {
      en: 'On a shared safari you pay per adult and per child. On a private vehicle you pay once, for a minimum of two seats. Infants ride free on a lap in both cases and do not take a seat. If you want the camp to yourselves, book the private majlis evening rather than a private car into the shared camp.',
      ar: 'في السفاري المشترك تدفعون عن كل بالغ وكل طفل. في المركبة الخاصة تدفعون مرة واحدة، بحد أدنى مقعدين. يركب الرضع مجاناً في الحضن في الحالتين ولا يأخذون مقعداً. إذا أردتم المخيم لكم وحدكم، احجزوا أمسية المجلس الخاص لا سيارة خاصة إلى المخيم المشترك.',
    },
  },
  {
    slug: 'five-or-ten-hours-with-a-driver',
    title: {
      en: 'Five or ten hours with a driver?',
      ar: 'خمس ساعات أم عشر مع سائق؟',
    },
    excerpt: {
      en: 'How to pick a chauffeur package in Dubai without paying for hours you will not use.',
      ar: 'كيف تختار باقة السائق في دبي دون دفع ساعات لن تستخدمها.',
    },
    category: { en: 'Chauffeur', ar: 'السائق الخاص' },
    publishedAt: '2026-11-20',
    relatedProductSlugs: ['executive-sedan-with-driver', 'business-van-with-driver'],
    body: {
      en: 'Five hours covers an airport arrival plus a hotel check-in and one meeting, or a mall and dinner evening. Ten hours suits a full day of meetings or a trip to Abu Dhabi and back. If you are unsure, book five and add extra hours at the fixed hourly rate; the driver can extend on the day. Trips outside Dubai need the outside-Dubai option so the driver can plan fuel and tolls.',
      ar: 'تكفي خمس ساعات لوصول من المطار مع تسجيل الدخول في الفندق واجتماع واحد، أو أمسية تسوق وعشاء. تناسب عشر ساعات يوماً كاملاً من الاجتماعات أو رحلة إلى أبوظبي والعودة. إذا لم تكن متأكداً، احجز خمس ساعات وأضف ساعات إضافية بالسعر الثابت؛ يمكن للسائق التمديد في اليوم نفسه. تحتاج الرحلات خارج دبي إلى خيار خارج دبي ليخطط السائق للوقود والرسوم.',
    },
  },
];
