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
    slug: 'what-to-wear-on-a-desert-safari',
    title: { en: 'What to wear on a desert safari', ar: 'ماذا ترتدي في سفاري الصحراء' },
    excerpt: {
      en: 'Light layers, closed shoes, and a scarf for the sand. Here is why each one matters.',
      ar: 'ملابس خفيفة وحذاء مغلق ووشاح للرمال. إليك سبب أهمية كل منها.',
    },
    category: { en: 'Planning', ar: 'التخطيط' },
    publishedAt: '2026-12-01',
    relatedProductSlugs: ['classic-evening-safari', 'buggy-1000cc-two-seat'],
    body: {
      en: 'Wear light, breathable clothes that cover your shoulders, and bring a warm layer from November to March, because the desert cools fast after sunset. Closed shoes are better than sandals: the sand is hot in the afternoon and gets into everything. Sunglasses and a scarf keep sand out of your eyes and mouth on buggies and quads. Leave large bags at the hotel, and keep your phone in a zipped pocket during dune bashing.',
      ar: 'ارتدِ ملابس خفيفة تسمح بمرور الهواء وتغطي الكتفين، واحضر طبقة دافئة من نوفمبر إلى مارس لأن الصحراء تبرد بسرعة بعد الغروب. الحذاء المغلق أفضل من الصندل: الرمال حارة بعد الظهر وتدخل في كل شيء. النظارات الشمسية والوشاح يحميان العينين والفم من الرمال على الباغي والدراجات الرباعية. اترك الحقائب الكبيرة في الفندق، واحفظ هاتفك في جيب مغلق أثناء التطعيس.',
    },
  },
];
