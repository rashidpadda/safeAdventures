import type { Localized } from './why-us';

/**
 * Trade login (the "Partner log in" button, the "Already a partner?" card and /trade/login) stays
 * OFF until there is a partner portal to log in to (Q35). While off, /trade/login is a 404 and the
 * entry points are not rendered. Switch on at build time with NEXT_PUBLIC_TRADE_LOGIN_ENABLED=true.
 */
export const TRADE_LOGIN_ENABLED = process.env.NEXT_PUBLIC_TRADE_LOGIN_ENABLED === 'true';

/** Library photo for the hero (resolved with `photoSrc`). */
export const TRADE_HERO_PHOTO = 'desert-camp';

/**
 * TODO(owner), Q4, plan section 9b "Verify before release": every figure, rate, promise and benefit
 * below is an UNCONFIRMED claim from the design board, or an unbuilt feature. Components render
 * each with `data-placeholder`. Numbers are bracket tokens; nothing here is a fact except the one
 * item marked `fact`. Do not turn these into plain copy.
 */
export const TRADE_CLAIMS = {
  lead: {
    en: 'Licensed by Dubai Tourism. Your guests get a great evening; you get commission or net rates and no extra work.',
    ar: 'مرخّصون من دائرة السياحة في دبي. يحصل ضيوفكم على أمسية رائعة، وتحصلون على عمولة أو أسعار صافية دون عناء إضافي.',
  },
  stats: [
    {
      value: '[PARTNERS]',
      label: { en: 'hotels and agents sell with us', ar: 'فنادق ووكلاء يبيعون معنا' },
    },
    {
      value: '[COMMISSION]',
      label: { en: 'commission, or net rates', ar: 'عمولة، أو أسعار صافية' },
    },
    {
      value: '[APPROVAL TIME]',
      label: { en: 'to approve your account', ar: 'للموافقة على حسابكم' },
    },
  ],
  audiences: [
    {
      icon: 'hotel',
      title: { en: 'Hotel concierges', ar: 'مسؤولو الاستقبال في الفنادق' },
      text: {
        en: '[COMMISSION] on every booking. A booking link and QR card for your desk, and one invoice a month.',
        ar: '[COMMISSION] على كل حجز. رابط حجز وبطاقة QR لمكتبكم، وفاتورة واحدة شهرياً.',
      },
    },
    {
      icon: 'agent',
      title: { en: 'Travel agents and tour operators', ar: 'وكلاء السفر ومنظمو الرحلات' },
      text: {
        en: 'Net rates, seats held for groups, and vouchers with your own logo if you want them.',
        ar: 'أسعار صافية، ومقاعد محجوزة للمجموعات، وقسائم بشعاركم إن رغبتم.',
      },
    },
    {
      icon: 'company',
      title: { en: 'Corporate and events', ar: 'الشركات والفعاليات' },
      text: {
        en: 'Private camps for [GROUP SIZE] guests, team days, and [INVOICING TERMS] for companies in the UAE.',
        ar: 'مخيمات خاصة لـ [GROUP SIZE] ضيف، وأيام فرق، و[INVOICING TERMS] للشركات في الإمارات.',
      },
    },
  ],
  steps: [
    {
      title: { en: 'Apply', ar: 'قدّموا الطلب' },
      text: { en: 'Send the form below.', ar: 'أرسلوا النموذج أدناه.' },
    },
    {
      title: { en: 'We check', ar: 'نراجع الطلب' },
      text: {
        en: 'We confirm your trade licence and reply within [REPLY TIME].',
        ar: 'نتحقق من رخصتكم التجارية ونرد خلال [REPLY TIME].',
      },
    },
    {
      title: { en: 'Start selling', ar: 'ابدأوا البيع' },
      text: {
        en: 'You get your rates and a WhatsApp line for your desk.',
        ar: 'تحصلون على أسعاركم وخط واتساب لمكتبكم.',
      },
    },
  ],
  /** What every partner gets: the first item is stated as fact, the rest describe things not built. */
  partnerGets: [
    {
      fact: true,
      text: {
        en: 'Live seats for every safari, the same as our website',
        ar: 'مقاعد مباشرة لكل رحلة، كما في موقعنا',
      },
    },
    {
      fact: false,
      text: {
        en: 'Guest updates on WhatsApp, so your desk gets fewer calls',
        ar: 'تحديثات للضيوف عبر واتساب، فتقل اتصالات مكتبكم',
      },
    },
    {
      fact: false,
      text: {
        en: 'A monthly statement and a VAT invoice in one PDF',
        ar: 'كشف شهري وفاتورة ضريبية في ملف PDF واحد',
      },
    },
    {
      fact: false,
      text: {
        en: 'One account manager who knows your hotel or agency',
        ar: 'مدير حساب واحد يعرف فندقكم أو وكالتكم',
      },
    },
  ] satisfies { fact: boolean; text: Localized }[],
  applyNote: {
    en: 'No fees and no minimum. We only need to know who you are.',
    ar: 'لا رسوم ولا حد أدنى. نحتاج فقط أن نعرف من أنتم.',
  },
  replyNote: {
    en: 'We reply within [REPLY TIME].',
    ar: 'نرد خلال [REPLY TIME].',
  },
  whatsappHours: {
    en: 'Our trade team answers on WhatsApp, [WHATSAPP HOURS].',
    ar: 'يرد فريقنا التجاري عبر واتساب، [WHATSAPP HOURS].',
  },
} as const;
