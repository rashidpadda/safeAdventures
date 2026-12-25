import type { CancellationPolicy } from './cancellation';
import type { Localized, ProductType } from './constants';
import type { PricedRule } from './pricing';
import {
  L,
  bringDesert,
  depot,
  freeDay,
  safety,
  sharedVariant,
  vehicleVariant,
} from './catalog-kit';
import { desertProducts } from './desert-catalog';

export interface SeedCategory {
  slug: string;
  group: 'desert' | 'chauffeur';
  name: Localized;
  description: Localized;
  order: number;
}

export interface SeedCity {
  slug: string;
  name: Localized;
}

export interface SeedVariant {
  slug: string;
  name: Localized;
  kind: 'shared' | 'private' | 'vip';
  minPax: number;
  maxPax: number;
  allowChild: boolean;
  allowInfant: boolean;
  ageRules: {
    adult: { min: number; max: number };
    child: { min: number; max: number };
    infant: { min: number; max: number };
  };
  slots: string[];
  capacity: number;
  cutoffMinutes: number;
  priceRules: PricedRule[];
}

export interface SeedAddon {
  slug: string;
  name: Localized;
  priceMinor: number;
  perPax: boolean;
  maxQty: number;
}

export interface SeedProduct {
  slug: string;
  type: ProductType;
  categorySlug: string;
  citySlug: string;
  title: Localized;
  summary: Localized;
  description: Localized;
  highlights: Localized[];
  itinerary: { title: Localized; body: Localized }[];
  inclusions: Localized[];
  exclusions: Localized[];
  whatToBring: Localized[];
  importantInfo: Localized[];
  safetyStandards: Localized[];
  meetingPoint: { lat: number; lng: number; text: Localized };
  pickupZones: Localized[];
  badges: string[];
  durationMinutes: number;
  languages: string[];
  confirmationType: 'instant' | 'on_request';
  cancellation: CancellationPolicy & { summary: Localized };
  faqs: { q: Localized; a: Localized }[];
  seoTitle: Localized;
  seoDescription: Localized;
  ratingAvg: number;
  ratingCount: number;
  featuredGroup?: 'desert' | 'chauffeur';
  /** Photo in apps/web/public/images/<imageKey>.jpg */
  imageKey: string;
  /** Chauffeur products only. */
  vehicle?: {
    model: Localized;
    className: Localized;
    seats: number;
    luggage: number;
    /** Price lines on the car card. Each reads the live price of one variant. */
    prices: { label: Localized; variantSlug: string }[];
  };
  /** Desert products only: where the product sits on the desert page and what its card shows. */
  safari?: SafariCardInfo;
  order: number;
  variants: SeedVariant[];
  addons: SeedAddon[];
}

/** Sections of the desert safaris page, in display order. */
export const SAFARI_SECTIONS = [
  'evening',
  'morning',
  'buggy',
  'quad',
  'overnight',
  'private',
  'camel',
  'balloon',
  'dinner',
  'trips',
] as const;
export type SafariSection = (typeof SAFARI_SECTIONS)[number];

export interface SafariCardInfo {
  section: SafariSection;
  /** Short label on the photo, such as "Best value". */
  label?: Localized;
  /** What the price buys, such as "Per buggy · 2 guests". */
  basis: Localized;
  /** Short facts shown as chips, such as "1000cc" or "Hotel pickup". */
  tags: Localized[];
}

export const seedCities: SeedCity[] = [
  { slug: 'uae', name: L('All emirates', 'جميع الإمارات') },
  { slug: 'dubai', name: L('Dubai', 'دبي') },
  { slug: 'abu-dhabi', name: L('Abu Dhabi', 'أبوظبي') },
  { slug: 'sharjah', name: L('Sharjah', 'الشارقة') },
];

/**
 * Services the site no longer sells. The seed switches these categories off in existing databases;
 * an admin can switch them back on.
 */
export const RETIRED_CATEGORY_SLUGS = ['car-with-driver', 'airport-transfers'];

export const seedCategories: SeedCategory[] = [
  {
    slug: 'desert-safaris',
    group: 'desert',
    order: 1,
    name: L('Desert safaris', 'سفاري الصحراء'),
    description: L(
      'Evening and morning safaris, private camps, buggies, and camel treks in the UAE desert, each with a safety briefing.',
      'سفاري مسائي وصباحي ومخيمات خاصة وباغي ورحلات جمال في صحراء الإمارات، مع إحاطة سلامة في كل رحلة.',
    ),
  },
];

export const seedProducts: SeedProduct[] = [
  {
    slug: 'golden-hour-dune-safari',
    type: 'safari',
    categorySlug: 'desert-safaris',
    citySlug: 'dubai',
    title: L('Golden Hour dune safari', 'سفاري الكثبان في الساعة الذهبية'),
    summary: L(
      'A shared evening in the Lahbab conservation corridor: briefing, marked dune drive, and a quiet camp dinner.',
      'أمسية مشتركة في ممر لهباب المحمي: إحاطة، وقيادة على كثبان محددة، وعشاء هادئ في المخيم.',
    ),
    description: L(
      'We leave Business Bay after a ten-minute safety briefing. The drive uses a marked corridor, with a lead vehicle and a sweep vehicle. At camp you get time to walk the flat sand before dinner. This is our most booked evening, and it is still capped so the convoy stays short.',
      'نغادر الخليج التجاري بعد إحاطة سلامة من عشر دقائق. تسير القيادة في ممر محدد، مع مركبة قائدة ومركبة ختامية. في المخيم يوجد وقت للمشي على الرمل المستوي قبل العشاء. هذه أكثر أمسياتنا حجزاً، وما زال العدد محدوداً لتبقى القافلة قصيرة.',
    ),
    highlights: [
      L('Briefing before anyone boards.', 'إحاطة قبل صعود أي ضيف.'),
      L(
        'Marked dune corridor, not an open free-for-all.',
        'ممر كثبان محدد، وليس قيادة مفتوحة بلا ضوابط.',
      ),
      L(
        'Camp dinner with a vegetarian option booked in advance.',
        'عشاء في المخيم مع خيار نباتي يُحجز مسبقاً.',
      ),
      L(
        'Hotel pickup inside central Dubai when you add it at checkout.',
        'توصيل من الفندق داخل دبي المركزية عند إضافته أثناء الدفع.',
      ),
    ],
    itinerary: [
      {
        title: L('Depot briefing', 'إحاطة المستودع'),
        body: L(
          'Headcount, seat belts, and the plan if someone feels unwell.',
          'عدّ الرؤوس وأحزمة الأمان وخطة من يشعر بتوعك.',
        ),
      },
      {
        title: L('Corridor drive', 'القيادة في الممر'),
        body: L(
          'About 40 minutes on marked sand with photo stops on flat ground.',
          'نحو ٤٠ دقيقة على رمل محدد مع توقف للصور على أرض مستوية.',
        ),
      },
      {
        title: L('Camp', 'المخيم'),
        body: L(
          'Walk, dinner, and a short sky talk. No wildlife handling.',
          'مشي وعشاء وحديث قصير عن السماء. لا تعامل مع الحيوانات.',
        ),
      },
      {
        title: L('Return', 'العودة'),
        body: L(
          'Sweep vehicle confirms the last guest is aboard.',
          'تؤكد المركبة الختامية صعود آخر ضيف.',
        ),
      },
    ],
    inclusions: [
      L('Shared 4×4 seat and camp dinner.', 'مقعد في سيارة دفع رباعي مشتركة وعشاء المخيم.'),
      L('Water, first aid, and the safety lead.', 'الماء والإسعافات وقائد السلامة.'),
      L(
        'Hotel pickup in Deira, Bur Dubai, and Sheikh Zayed Road when selected.',
        'توصيل من الفندق في ديرة وبر دبي وشارع الشيخ زايد عند اختياره.',
      ),
    ],
    exclusions: [
      L(
        'Quad bikes, which are a separate add-on with their own briefing.',
        'الدراجات الرباعية، وهي إضافة منفصلة بإحاطتها الخاصة.',
      ),
      L('Personal travel insurance.', 'تأمين السفر الشخصي.'),
    ],
    whatToBring: bringDesert,
    importantInfo: [
      L(
        'Not suitable for guests with back or neck injuries.',
        'غير مناسب لمن لديهم إصابة في الظهر أو الرقبة.',
      ),
      L(
        'The last pickup is three hours before departure.',
        'آخر موعد للتوصيل قبل المغادرة بثلاث ساعات.',
      ),
    ],
    safetyStandards: safety,
    meetingPoint: depot,
    pickupZones: [
      L('Deira and Bur Dubai hotels', 'فنادق ديرة وبر دبي'),
      L(
        'Sheikh Zayed Road, trade centre to Dubai Marina',
        'شارع الشيخ زايد، من المركز التجاري إلى مرسى دبي',
      ),
    ],
    badges: ['bestseller', 'free_cancellation'],
    durationMinutes: 360,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L('Is the dune drive optional?', 'هل قيادة الكثبان اختيارية؟'),
        a: L(
          'Yes. Tell the lead at the depot and you can ride the flat track to camp.',
          'نعم. أخبر القائد في المستودع ويمكنك ركوب المسار المستوي إلى المخيم.',
        ),
      },
      {
        q: L('Can infants come?', 'هل يحضر الرضع؟'),
        a: L(
          'Yes, on a lap, free of charge. They do not get their own seat.',
          'نعم، في الحضن ومجاناً. لا يحصلون على مقعد مستقل.',
        ),
      },
    ],
    seoTitle: L('Golden Hour dune safari in Dubai', 'سفاري الساعة الذهبية في دبي'),
    seoDescription: L(
      'Shared evening dune safari with a safety briefing, marked drive, and camp dinner.',
      'سفاري مسائي مشترك مع إحاطة سلامة وقيادة محددة وعشاء في المخيم.',
    ),
    ratingAvg: 4.8,
    ratingCount: 126,
    featuredGroup: 'desert',
    imageKey: 'dune-bashing',
    safari: {
      section: 'evening',
      basis: L('Per person · shared 4×4', 'للشخص · سيارة دفع رباعي مشتركة'),
      tags: [
        L('Safety briefing', 'إحاطة سلامة'),
        L('Marked dune drive', 'قيادة على كثبان محددة'),
        L('Camp dinner', 'عشاء المخيم'),
        L('Lahbab dunes', 'كثبان لهباب'),
      ],
    },
    order: 1,
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared dune seat',
        ar: 'مقعد مشترك في الكثبان',
        adult: 24900,
        child: 17400,
        slots: ['15:00'],
        weekend: true,
      }),
      vehicleVariant({
        slug: 'private',
        en: 'Private vehicle',
        ar: 'مركبة خاصة',
        kind: 'private',
        amountMinor: 89900,
        minPax: 2,
        maxPax: 6,
        slots: ['15:00'],
      }),
    ],
    addons: [
      {
        slug: 'quad',
        name: L('Guided quad session', 'جلسة دراجة رباعية موجهة'),
        priceMinor: 15000,
        perPax: false,
        maxQty: 2,
      },
      {
        slug: 'photo',
        name: L('Photo set from the lead', 'مجموعة صور من القائد'),
        priceMinor: 7500,
        perPax: false,
        maxQty: 1,
      },
    ],
  },
  {
    slug: 'private-majlis-camp',
    type: 'safari',
    categorySlug: 'desert-safaris',
    citySlug: 'dubai',
    title: L('Private majlis camp evening', 'أمسية المخيم والمجلس الخاص'),
    summary: L(
      'A private camp for your group: one vehicle, one host, and dinner served at a low table.',
      'مخيم خاص لمجموعتكم: مركبة واحدة ومضيف واحد وعشاء على طاولة منخفضة.',
    ),
    description: L(
      'This evening skips the shared convoy. Your host meets you at the depot, drives a single vehicle, and opens a camp that is not used by other bookings that night. It suits families who want a slower pace.',
      'تتخطى هذه الأمسية القافلة المشتركة. يقابلكم المضيف في المستودع، ويقود مركبة واحدة، ويفتح مخيماً لا تستخدمه حجوزات أخرى تلك الليلة. تناسب العائلات التي تريد إيقاعاً أهدأ.',
    ),
    highlights: [
      L('One vehicle for your group.', 'مركبة واحدة لمجموعتكم.'),
      L('Camp held only for your booking that night.', 'المخيم محجوز لحجزكم فقط تلك الليلة.'),
      L('Dinner plated, not a buffet line.', 'عشاء يُقدم على المائدة، وليس بوفيه.'),
    ],
    itinerary: [
      {
        title: L('Private briefing', 'إحاطة خاصة'),
        body: L('The host briefs only your group.', 'يوجّه المضيف مجموعتكم فقط.'),
      },
      {
        title: L('Drive', 'القيادة'),
        body: L(
          'A shorter dune section, with more time in camp.',
          'مقطع كثبان أقصر، مع وقت أطول في المخيم.',
        ),
      },
      {
        title: L('Majlis dinner', 'عشاء المجلس'),
        body: L(
          'Seated dinner and tea. Alcohol is not served.',
          'عشاء جلوسي وشاي. لا تُقدم مشروبات كحولية.',
        ),
      },
    ],
    inclusions: [
      L('Private vehicle and host.', 'مركبة خاصة ومضيف.'),
      L('Seated dinner and water.', 'عشاء جلوسي وماء.'),
    ],
    exclusions: [
      L('Hotel pickup, quoted on request.', 'توصيل الفندق، ويُسعر عند الطلب.'),
      L('Quad bikes.', 'الدراجات الرباعية.'),
    ],
    whatToBring: bringDesert,
    importantInfo: [
      L(
        'Minimum two guests. The vehicle price does not change with a third seat.',
        'الحد الأدنى ضيفان. سعر المركبة لا يتغير مع المقعد الثالث.',
      ),
    ],
    safetyStandards: safety,
    meetingPoint: depot,
    pickupZones: [
      L('Pickup is not included. Meet at the depot.', 'التوصيل غير مشمول. اللقاء في المستودع.'),
    ],
    badges: ['top_rated', 'free_cancellation'],
    durationMinutes: 420,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: {
      kind: 'free_until_hours',
      hours: 48,
      summary: L(
        'Free cancellation until 48 hours before the start.',
        'إلغاء مجاني حتى ٤٨ ساعة قبل البداية.',
      ),
    },
    faqs: [
      {
        q: L('Is this a shared camp?', 'هل المخيم مشترك؟'),
        a: L('No. The camp is held for your booking only.', 'لا. المخيم محجوز لحجزكم فقط.'),
      },
    ],
    seoTitle: L('Private majlis camp evening in Dubai', 'أمسية مخيم ومجلس خاص في دبي'),
    seoDescription: L(
      'A private desert camp with one vehicle, one host, and a seated dinner.',
      'مخيم صحراوي خاص بمركبة واحدة ومضيف واحد وعشاء جلوسي.',
    ),
    ratingAvg: 4.9,
    ratingCount: 64,
    featuredGroup: 'desert',
    imageKey: 'desert-camp',
    safari: {
      section: 'private',
      label: L('Private camp', 'مخيم خاص'),
      basis: L('Per car · up to 6 guests', 'للسيارة · حتى ٦ ضيوف'),
      tags: [
        L('Private 4×4', 'سيارة دفع رباعي خاصة'),
        L('Private host', 'مضيف خاص'),
        L('Seated dinner', 'عشاء جلوسي'),
      ],
    },
    order: 2,
    variants: [
      vehicleVariant({
        slug: 'vip',
        en: 'Private camp vehicle',
        ar: 'مركبة المخيم الخاص',
        kind: 'vip',
        amountMinor: 149900,
        minPax: 2,
        maxPax: 6,
        slots: ['15:30'],
        capacity: 3,
      }),
    ],
    addons: [
      {
        slug: 'cake',
        name: L('Plain celebration cake', 'كيك احتفال سادة'),
        priceMinor: 12000,
        perPax: false,
        maxQty: 1,
      },
    ],
  },
  {
    slug: 'red-dune-buggy-session',
    type: 'safari',
    categorySlug: 'desert-safaris',
    citySlug: 'dubai',
    title: L('Red dune buggy session', 'جلسة باغي الكثبان الحمراء'),
    summary: L(
      'Ninety guided minutes on a marked buggy loop. Drivers must be 16 or older.',
      'تسعون دقيقة موجهة على حلقة باغي محددة. عمر السائق ١٦ سنة أو أكثر.',
    ),
    description: L(
      'You drive a buggy on a loop we mark each morning. A guide leads, and a marshal closes the loop. There is no free roaming. Goggles and a briefing are part of the session, not an extra.',
      'تقودون الباغي على حلقة نحددها كل صباح. يتقدم دليل ويغلق مشرف الحلقة. لا تجول حر. النظارات والإحاطة جزء من الجلسة وليستا إضافة.',
    ),
    highlights: [
      L('Marked loop with a lead and a marshal.', 'حلقة محددة مع قائد ومشرف.'),
      L('Goggles and a helmet check before the start.', 'فحص النظارات والخوذة قبل البداية.'),
      L('Drivers aged 16 and over only.', 'السائقون من عمر ١٦ سنة فأكثر فقط.'),
    ],
    itinerary: [
      {
        title: L('Fit and brief', 'القياس والإحاطة'),
        body: L('Helmet, goggles, and the hand signals.', 'الخوذة والنظارات وإشارات اليد.'),
      },
      {
        title: L('Loop', 'الحلقة'),
        body: L(
          'Guided laps. The marshal can stop the session.',
          'لفات موجهة. يمكن للمشرف إيقاف الجلسة.',
        ),
      },
    ],
    inclusions: [L('Buggy, helmet, goggles, guide.', 'الباغي والخوذة والنظارات والدليل.')],
    exclusions: [
      L('Transport to the depot.', 'النقل إلى المستودع.'),
      L('Passengers under 16.', 'الركاب دون ١٦ سنة.'),
    ],
    whatToBring: [
      L(
        'Closed shoes and a driver’s licence or passport for age.',
        'حذاء مغلق ورخصة قيادة أو جواز لإثبات العمر.',
      ),
      L('Clothes you can move in. Sand gets in.', 'ملابس تتيح الحركة. الرمل يدخل.'),
    ],
    importantInfo: [
      L(
        'We cancel the session if wind hides the loop markers.',
        'نلغي الجلسة إذا أخفت الرياح علامات الحلقة.',
      ),
    ],
    safetyStandards: [
      L(
        'Helmet strap checked by the marshal, not by the guest alone.',
        'يفحص المشرف حزام الخوذة، وليس الضيف وحده.',
      ),
      ...safety,
    ],
    meetingPoint: depot,
    pickupZones: [L('No hotel pickup on this session.', 'لا توصيل من الفندق في هذه الجلسة.')],
    badges: ['instant'],
    durationMinutes: 90,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L('Can a child ride along?', 'هل يركب الطفل مع السائق؟'),
        a: L(
          'No. This session is drivers aged 16 and over only.',
          'لا. هذه الجلسة للسائقين من عمر ١٦ فأكثر فقط.',
        ),
      },
    ],
    seoTitle: L('Guided red dune buggy session', 'جلسة باغي موجهة في الكثبان الحمراء'),
    seoDescription: L(
      'A 90-minute guided buggy loop for drivers aged 16 and over.',
      'حلقة باغي موجهة لتسعين دقيقة للسائقين من عمر ١٦ فأكثر.',
    ),
    ratingAvg: 4.7,
    ratingCount: 88,
    featuredGroup: 'desert',
    imageKey: 'dune-buggy',
    safari: {
      section: 'buggy',
      label: L('Self-drive loop', 'حلقة قيادة ذاتية'),
      basis: L('Per driver', 'لكل سائق'),
      tags: [
        L('90 mins', '٩٠ دقيقة'),
        L('Marked loop', 'حلقة محددة'),
        L('Driver 16+', 'السائق ١٦+'),
        L('Helmet and goggles', 'خوذة ونظارات'),
      ],
    },
    order: 3,
    variants: [
      sharedVariant({
        slug: 'driver',
        en: 'Driver seat',
        ar: 'مقعد السائق',
        adult: 34900,
        child: 0,
        slots: ['09:00', '16:00'],
        maxPax: 1,
        allowChild: false,
        allowInfant: false,
        capacity: 8,
      }),
    ],
    addons: [],
  },
  {
    slug: 'morning-dunes-sandboarding',
    type: 'safari',
    categorySlug: 'desert-safaris',
    citySlug: 'dubai',
    title: L('Morning dunes and sandboarding', 'كثبان الصباح والتزلج على الرمال'),
    summary: L(
      'Cool early hours in the red dunes: a dune drive, sandboarding lessons, and breakfast in the shade.',
      'ساعات الصباح الباردة في الكثبان الحمراء: قيادة على الكثبان ودروس تزلج على الرمال وفطور في الظل.',
    ),
    description: L(
      'Before the sand heats up, we drive to the red dunes for a short dune drive and a sandboarding session with a coach. Boards and wax are provided, and the slope is chosen for beginners. Breakfast is served under a shade canopy before we head back.',
      'قبل أن تسخن الرمال نتوجه إلى الكثبان الحمراء لقيادة قصيرة وجلسة تزلج على الرمال مع مدرب. نوفر الألواح والشمع، ويُختار المنحدر للمبتدئين. يُقدَّم الفطور تحت مظلة قبل العودة.',
    ),
    highlights: [
      L('Sandboarding coach and boards included.', 'مدرب التزلج والألواح مشمولة.'),
      L('Cooler morning temperatures.', 'حرارة صباحية أبرد.'),
      L('Breakfast in the shade at the dunes.', 'فطور في الظل عند الكثبان.'),
    ],
    itinerary: [
      {
        title: L('Hotel pickup', 'التوصيل من الفندق'),
        body: L('Pickup from 07:00 in central Dubai.', 'التوصيل من الساعة ٧:٠٠ في وسط دبي.'),
      },
      {
        title: L('Dune drive', 'القيادة على الكثبان'),
        body: L('About 25 minutes on marked dunes.', 'نحو ٢٥ دقيقة على كثبان محددة.'),
      },
      {
        title: L('Sandboarding', 'التزلج على الرمال'),
        body: L(
          'Lesson, then free runs on a beginner slope.',
          'درس ثم انزلاقات حرة على منحدر للمبتدئين.',
        ),
      },
      {
        title: L('Breakfast and return', 'الفطور والعودة'),
        body: L('Back at your hotel by about 12:00.', 'العودة إلى فندقك نحو الساعة ١٢:٠٠.'),
      },
    ],
    inclusions: [
      L(
        'Shared 4×4 seat with hotel pickup.',
        'مقعد في سيارة دفع رباعي مشتركة مع التوصيل من الفندق.',
      ),
      L('Sandboard, wax, and coach.', 'لوح التزلج والشمع والمدرب.'),
      L('Breakfast and water.', 'الفطور والماء.'),
    ],
    exclusions: [L('Personal travel insurance.', 'تأمين السفر الشخصي.')],
    whatToBring: bringDesert,
    importantInfo: [
      L(
        'Children must be 6 or older to sandboard.',
        'يجب أن يكون عمر الطفل ٦ سنوات أو أكثر للتزلج.',
      ),
    ],
    safetyStandards: safety,
    meetingPoint: depot,
    pickupZones: [L('Central Dubai hotels', 'فنادق وسط دبي')],
    badges: ['free_cancellation'],
    durationMinutes: 300,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L(
          'I have never sandboarded. Is that fine?',
          'لم أتزلج على الرمال من قبل. هل هذا مناسب؟',
        ),
        a: L(
          'Yes. The coach starts on a gentle slope and you can sit or stand.',
          'نعم. يبدأ المدرب على منحدر لطيف ويمكنك الجلوس أو الوقوف.',
        ),
      },
    ],
    seoTitle: L(
      'Morning dune safari and sandboarding in Dubai',
      'سفاري صباحي وتزلج على الرمال في دبي',
    ),
    seoDescription: L(
      'Morning dune drive with a sandboarding coach and breakfast in the desert.',
      'قيادة صباحية على الكثبان مع مدرب تزلج وفطور في الصحراء.',
    ),
    ratingAvg: 4.7,
    ratingCount: 64,
    featuredGroup: 'desert',
    imageKey: 'sandboarding',
    safari: {
      section: 'morning',
      basis: L('Per person · shared 4×4', 'للشخص · سيارة دفع رباعي مشتركة'),
      tags: [
        L('Hotel pickup', 'توصيل من الفندق'),
        L('Dune drive', 'قيادة على الكثبان'),
        L('Sandboarding coach', 'مدرب تزلج'),
        L('Breakfast', 'فطور'),
      ],
    },
    order: 4,
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared seat',
        ar: 'مقعد مشترك',
        adult: 19900,
        child: 14900,
        slots: ['07:00'],
      }),
    ],
    addons: [],
  },
  {
    slug: 'sunset-camel-trek',
    type: 'safari',
    categorySlug: 'desert-safaris',
    citySlug: 'dubai',
    title: L('Sunset camel trek', 'رحلة الجمال عند الغروب'),
    summary: L(
      'A slow camel walk across the dunes at sunset, led on foot by a handler, with Arabic coffee and dates.',
      'مسير هادئ على ظهور الجمال عبر الكثبان عند الغروب، يقوده مرافق سيراً على الأقدام، مع القهوة العربية والتمر.',
    ),
    description: L(
      'Each camel is led on foot by its handler, so there is no riding experience needed. The walk takes about 45 minutes and ends at a small majlis for Arabic coffee, dates, and the last of the light.',
      'يقود كل جمل مرافقه سيراً على الأقدام، لذلك لا تحتاج إلى خبرة في الركوب. يستغرق المسير نحو ٤٥ دقيقة وينتهي في مجلس صغير للقهوة العربية والتمر وآخر ضوء النهار.',
    ),
    highlights: [
      L('Handler leads every camel on foot.', 'يقود المرافق كل جمل سيراً على الأقدام.'),
      L('Sunset over the dunes.', 'الغروب فوق الكثبان.'),
      L('Arabic coffee and dates.', 'القهوة العربية والتمر.'),
    ],
    itinerary: [
      {
        title: L('Meet the camels', 'التعرف على الجمال'),
        body: L('Short briefing on mounting and posture.', 'إحاطة قصيرة عن الركوب ووضعية الجلوس.'),
      },
      {
        title: L('Trek', 'المسير'),
        body: L('About 45 minutes across the dunes.', 'نحو ٤٥ دقيقة عبر الكثبان.'),
      },
      {
        title: L('Majlis', 'المجلس'),
        body: L('Coffee, dates, and photos at sunset.', 'قهوة وتمر وصور عند الغروب.'),
      },
    ],
    inclusions: [
      L('Camel ride with handler.', 'ركوب الجمل مع المرافق.'),
      L('Arabic coffee, dates, and water.', 'القهوة العربية والتمر والماء.'),
    ],
    exclusions: [L('Hotel pickup.', 'التوصيل من الفندق.')],
    whatToBring: bringDesert,
    importantInfo: [L('Maximum rider weight is 110 kg.', 'الحد الأقصى لوزن الراكب ١١٠ كغ.')],
    safetyStandards: safety,
    meetingPoint: depot,
    pickupZones: [],
    badges: ['free_cancellation'],
    durationMinutes: 120,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L('Can children ride?', 'هل يمكن للأطفال الركوب؟'),
        a: L(
          'Yes, from age 5, sharing a camel with an adult.',
          'نعم، من عمر ٥ سنوات، مع بالغ على الجمل نفسه.',
        ),
      },
    ],
    seoTitle: L('Sunset camel trek in Dubai', 'رحلة الجمال عند الغروب في دبي'),
    seoDescription: L(
      'Handler-led camel walk at sunset with Arabic coffee and dates.',
      'مسير على الجمال عند الغروب بقيادة مرافق مع القهوة العربية والتمر.',
    ),
    ratingAvg: 4.9,
    ratingCount: 41,
    featuredGroup: 'desert',
    imageKey: 'camel',
    safari: {
      section: 'camel',
      label: L('Sunset', 'الغروب'),
      basis: L('Per person', 'للشخص'),
      tags: [
        L('45 mins trek', '٤٥ دقيقة مسير'),
        L('Handler-led', 'بقيادة مرافق'),
        L('Coffee and dates', 'قهوة وتمر'),
      ],
    },
    order: 5,
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Camel seat',
        ar: 'مقعد على الجمل',
        adult: 15900,
        child: 9900,
        slots: ['16:00'],
        capacity: 10,
      }),
    ],
    addons: [],
  },
  ...desertProducts,
];

export const seedPromos = [
  {
    code: 'WELCOME10',
    type: 'percent' as const,
    value: 10,
    minSpendMinor: 20000,
    usageLimit: 1000,
  },
];

export function categoryBySlug(slug: string): SeedCategory | undefined {
  return seedCategories.find((category) => category.slug === slug);
}

export function cityBySlug(slug: string): SeedCity | undefined {
  return seedCities.find((city) => city.slug === slug);
}

export function productFromPrice(product: SeedProduct): number {
  let min = Number.POSITIVE_INFINITY;
  for (const variant of product.variants) {
    for (const rule of variant.priceRules) {
      if (rule.priority !== 0) continue;
      if (rule.paxType === 'adult' || rule.paxType === 'vehicle')
        min = Math.min(min, rule.amountMinor);
    }
  }
  return Number.isFinite(min) ? min : 0;
}

/** What a car card shows: vehicle facts plus live prices read from variants and add-ons. */
/**
 * True when a product lists real hotel pickup: a pickup zone that is not a "no pickup" note (one
 * product lists "No hotel pickup on this session."). The storefront's "Hotel pickup" filter and
 * card line read the `hotelPickup` field the catalog card carries from this rule.
 */
export function hasHotelPickup(pickupZones: readonly { en: string }[]): boolean {
  return pickupZones.some((zone) => !/^no\b/i.test(zone.en.trim()));
}

export interface CardVehicle {
  model: Localized;
  className: Localized;
  seats: number;
  luggage: number;
  prices: { label: Localized; amountMinor: number }[];
  outsideDubaiMinor: number | null;
}

/** Base price of a variant: the default adult or per-vehicle rule. */
export function variantBasePrice(variant: {
  priceRules: { paxType: string; amountMinor: number; priority: number }[];
}): number {
  return (
    variant.priceRules.find(
      (rule) => rule.priority === 0 && (rule.paxType === 'adult' || rule.paxType === 'vehicle'),
    )?.amountMinor ?? 0
  );
}

export function cardVehicle(
  vehicle: SeedProduct['vehicle'] | null | undefined,
  variants: {
    slug: string;
    priceRules: { paxType: string; amountMinor: number; priority: number }[];
  }[],
  addons: { slug: string; priceMinor: number }[],
): CardVehicle | null {
  if (!vehicle) return null;
  return {
    model: vehicle.model,
    className: vehicle.className,
    seats: vehicle.seats,
    luggage: vehicle.luggage,
    prices: (vehicle.prices ?? []).flatMap((line) => {
      const variant = variants.find((item) => item.slug === line.variantSlug);
      return variant ? [{ label: line.label, amountMinor: variantBasePrice(variant) }] : [];
    }),
    outsideDubaiMinor: addons.find((addon) => addon.slug === 'outside-dubai')?.priceMinor ?? null,
  };
}
