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
    slug: 'al-ain-with-children',
    title: { en: 'A calmer day in Al Ain with children', ar: 'يوم أهدأ في العين مع الأطفال' },
    excerpt: {
      en: 'The oasis day is long. Here is how we shorten the walk without skipping the shade.',
      ar: 'يوم الواحة طويل. هكذا نقصّر المشي دون أن نتخطى الظل.',
    },
    category: { en: 'Families', ar: 'العائلات' },
    publishedAt: '2026-09-12',
    relatedProductSlugs: ['oasis-fort-garden'],
    body: {
      en: 'Tell the guide at pickup if a child tires easily. The oasis loop has a short version that still includes the shade break. The drive from Dubai is the hard part, not the walk. Infants are free, but two hours each way is a real sitting time, so bring whatever they usually travel with.',
      ar: 'أخبروا المرشد عند التوصيل إذا كان الطفل يتعب بسرعة. لمسار الواحة نسخة قصيرة ما زالت تشمل استراحة الظل. القيادة من دبي هي الجزء الأصعب، لا المشي. الرضع مجاناً، لكن ساعتين في كل اتجاه وقت جلوس حقيقي، فأحضروا ما يسافرون به عادة.',
    },
  },
];
