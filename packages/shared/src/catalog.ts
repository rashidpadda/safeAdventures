import type { CancellationPolicy } from './cancellation';
import type { Localized, ProductType } from './constants';
import type { PriceRule } from './pricing';

export interface SeedCategory {
  slug: string;
  group: 'desert' | 'attractions' | 'sport' | 'tours' | 'cruise' | 'water' | 'transfers';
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
  priceRules: PriceRule[];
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
  featuredGroup?: 'desert' | 'attractions' | 'tours';
  imageKey: string;
  order: number;
  variants: SeedVariant[];
  addons: SeedAddon[];
}

const L = (en: string, ar: string): Localized => ({ en, ar });

const ages = {
  adult: { min: 12, max: 99 },
  child: { min: 3, max: 11 },
  infant: { min: 0, max: 2 },
};

const depot = {
  lat: 25.143,
  lng: 55.23,
  text: L(
    'Bay 4, safeAdventures depot, Al Quoz Industrial 1, Dubai',
    'الرصيف ٤، مستودع سيف أدفنتشرز، القوز الصناعية ١، دبي',
  ),
};

const safety = [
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

function moneyRule(
  paxType: PriceRule['paxType'],
  amountMinor: number,
  priority = 0,
  extra: Partial<PriceRule> = {},
): PriceRule {
  return { paxType, amountMinor, priority, ...extra };
}

function sharedVariant(options: {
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

function vehicleVariant(options: {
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

const freeDay: CancellationPolicy & { summary: Localized } = {
  kind: 'free_until_hours',
  hours: 24,
  summary: L(
    'Free cancellation until 24 hours before the start time.',
    'إلغاء مجاني حتى ٢٤ ساعة قبل موعد البداية.',
  ),
};

export const seedCities: SeedCity[] = [
  { slug: 'dubai', name: L('Dubai', 'دبي') },
  { slug: 'abu-dhabi', name: L('Abu Dhabi', 'أبوظبي') },
  { slug: 'al-ain', name: L('Al Ain', 'العين') },
  { slug: 'sharjah', name: L('Sharjah', 'الشارقة') },
];

export const seedCategories: SeedCategory[] = [
  {
    slug: 'desert-safaris',
    group: 'desert',
    order: 1,
    name: L('Desert safaris', 'سفاري الصحراء'),
    description: L(
      'Shared and private evenings in the dunes, with a safety briefing before the sand.',
      'أمسيات مشتركة وخاصة في الكثبان، مع إحاطة سلامة قبل الرمال.',
    ),
  },
  {
    slug: 'desert-experiences',
    group: 'desert',
    order: 2,
    name: L('Desert experiences', 'تجارب صحراوية'),
    description: L(
      'Slower camps, majlis dinners, and private time away from the convoy.',
      'مخيمات أهدأ، وعشاء مجلس، ووقت خاص بعيداً عن القافلة.',
    ),
  },
  {
    slug: 'dune-buggies',
    group: 'desert',
    order: 3,
    name: L('Dune buggies', 'باغي الكثبان'),
    description: L(
      'Guided buggy sessions on a marked course. Drivers must be 16 or older.',
      'جلسات باغي موجهة على مسار محدد. عمر السائق ١٦ سنة أو أكثر.',
    ),
  },
  {
    slug: 'school-trips',
    group: 'desert',
    order: 4,
    name: L('School trips', 'رحلات المدارس'),
    description: L(
      'Day programmes for schools, with headcounts, shade, and a written brief for teachers.',
      'برامج نهارية للمدارس، مع عدّ الرؤوس والظل وموجز مكتوب للمعلمين.',
    ),
  },
  {
    slug: 'entry-tickets',
    group: 'attractions',
    order: 5,
    name: L('Entry tickets', 'تذاكر الدخول'),
    description: L(
      'Timed entry for galleries and viewpoints we operate or package ourselves.',
      'دخول بتوقيت لمعارض ونقاط مشاهدة نشغّلها أو نجهّزها بأنفسنا.',
    ),
  },
  {
    slug: 'passes',
    group: 'attractions',
    order: 6,
    name: L('Passes', 'الباقات'),
    description: L(
      'City passes are being prepared. You can browse the activities they will include.',
      'باقات المدينة قيد التجهيز. يمكنكم تصفح الأنشطة التي ستشملها.',
    ),
  },
  {
    slug: 'sports-events',
    group: 'sport',
    order: 7,
    name: L('Sports and heritage meets', 'لقاءات الرياضة والتراث'),
    description: L(
      'Small hosted meets, confirmed once the handler accepts the group.',
      'لقاءات صغيرة باستضافة، تُؤكد عندما يقبل المنظم المجموعة.',
    ),
  },
  {
    slug: 'city-tours',
    group: 'tours',
    order: 8,
    name: L('City tours', 'جولات المدينة'),
    description: L(
      'Walking and driving days in Dubai, Abu Dhabi, Al Ain, and Sharjah.',
      'أيام مشي وقيادة في دبي وأبوظبي والعين والشارقة.',
    ),
  },
  {
    slug: 'cruise-boat',
    group: 'cruise',
    order: 9,
    name: L('Cruise and boat tours', 'رحلات القوارب'),
    description: L(
      'Harbour cruises with life jackets sized before you board.',
      'رحلات في الميناء مع سترات نجاة تُقاس قبل الصعود.',
    ),
  },
  {
    slug: 'waterparks',
    group: 'water',
    order: 10,
    name: L('Waterparks', 'الحدائق المائية'),
    description: L(
      'Full-day entry to Dune Lagoon, our sample waterpark product.',
      'دخول ليوم كامل إلى ديون لاجون، منتجنا التجريبي للحديقة المائية.',
    ),
  },
  {
    slug: 'transfers',
    group: 'transfers',
    order: 11,
    name: L('Transfers', 'التوصيل'),
    description: L(
      'Private airport pickups with a named driver and a child seat on request.',
      'توصيل خاص من المطار مع سائق محدد ومقعد طفل عند الطلب.',
    ),
  },
];

const bringDesert = [
  L('Closed shoes with a heel strap.', 'حذاء مغلق بحزام للكعب.'),
  L('A light layer for the air-conditioned ride back.', 'طبقة خفيفة لطريق العودة في التكييف.'),
  L('Any personal medicine in its original pack.', 'أي دواء شخصي في علبته الأصلية.'),
  L('Sunglasses. We carry spare water.', 'نظارات شمس. نوفر ماء إضافياً.'),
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
      'We leave Al Quoz after a ten-minute safety briefing. The drive uses a marked corridor, with a lead vehicle and a sweep vehicle. At camp you get time to walk the flat sand before dinner. This is our most booked evening, and it is still capped so the convoy stays short.',
      'نغادر القوز بعد إحاطة سلامة من عشر دقائق. تسير القيادة في ممر محدد، مع مركبة قائدة ومركبة ختامية. في المخيم يوجد وقت للمشي على الرمل المستوي قبل العشاء. هذه أكثر أمسياتنا حجزاً، وما زال العدد محدوداً لتبقى القافلة قصيرة.',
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
    imageKey: 'dunes',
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
    categorySlug: 'desert-experiences',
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
    imageKey: 'camp',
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
    categorySlug: 'dune-buggies',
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
    imageKey: 'buggy',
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
    slug: 'young-explorers-desert-day',
    type: 'tour',
    categorySlug: 'school-trips',
    citySlug: 'dubai',
    title: L('Young explorers desert day', 'يوم المستكشفين الصغار في الصحراء'),
    summary: L(
      'A school day with shade, a written teacher brief, and activities that stay on flat sand.',
      'يوم مدرسي مع ظل وموجز مكتوب للمعلم وأنشطة تبقى على الرمل المستوي.',
    ),
    description: L(
      'Built for class groups. We send the teacher a written plan three days ahead: timings, headcount method, and a named first-aider. Students stay on flat ground. There is no dune bashing on this product.',
      'مصمم للمجموعات الصفية. نرسل للمعلم خطة مكتوبة قبل ثلاثة أيام: المواعيد وطريقة العدّ ومسعف محدد. يبقى الطلاب على أرض مستوية. لا توجد قيادة عنيفة على الكثبان في هذا المنتج.',
    ),
    highlights: [
      L('Written brief for the teacher before the day.', 'موجز مكتوب للمعلم قبل اليوم.'),
      L('Shade tents and extra water.', 'خيام ظل وماء إضافي.'),
      L('Activities on flat sand only.', 'أنشطة على الرمل المستوي فقط.'),
    ],
    itinerary: [
      {
        title: L('Arrival count', 'عدّ الوصول'),
        body: L('Teacher and lead count together.', 'يعد المعلم والقائد معاً.'),
      },
      {
        title: L('Stations', 'المحطات'),
        body: L(
          'Map reading, a short walk, and a packed lunch in the shade.',
          'قراءة الخريطة ومشي قصير وغداء مغلف في الظل.',
        ),
      },
    ],
    inclusions: [
      L('Lead, shade, water, and the written brief.', 'القائد والظل والماء والموجز المكتوب.'),
    ],
    exclusions: [
      L('Coach hire from the school.', 'استئجار الحافلة من المدرسة.'),
      L('Dune driving.', 'قيادة الكثبان.'),
    ],
    whatToBring: [
      L('Sun hat and a labelled water bottle.', 'قبعة شمس وقنينة ماء مكتوب عليها الاسم.'),
      L('The school’s own medical list.', 'قائمة المدرسة الطبية.'),
    ],
    importantInfo: [
      L(
        'Sample inventory allows a small booking so the flow can be tried. Live school contracts will set a group minimum.',
        'المخزون التجريبي يسمح بحجز صغير لتجربة المسار. عقود المدارس الفعلية ستحدد حداً أدنى للمجموعة.',
      ),
    ],
    safetyStandards: [
      L(
        'Two adults from the school stay with the group at all times.',
        'يبقى بالغان من المدرسة مع المجموعة طوال الوقت.',
      ),
      ...safety,
    ],
    meetingPoint: depot,
    pickupZones: [
      L('Schools arrange their own coach to the depot.', 'ترتب المدارس حافلتها إلى المستودع.'),
    ],
    badges: ['free_cancellation'],
    durationMinutes: 300,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: {
      kind: 'free_until_hours',
      hours: 72,
      summary: L(
        'Free cancellation until 72 hours before the visit.',
        'إلغاء مجاني حتى ٧٢ ساعة قبل الزيارة.',
      ),
    },
    faqs: [
      {
        q: L('Do you drive the dunes with students?', 'هل تقودون الكثبان مع الطلاب؟'),
        a: L('No. This day stays on flat sand.', 'لا. يبقى هذا اليوم على الرمل المستوي.'),
      },
    ],
    seoTitle: L('School desert day in Dubai', 'يوم صحراوي مدرسي في دبي'),
    seoDescription: L(
      'A flat-sand school day with a written teacher brief and named first aid.',
      'يوم مدرسي على رمل مستوٍ مع موجز مكتوب للمعلم وإسعاف محدد.',
    ),
    ratingAvg: 4.9,
    ratingCount: 22,
    imageKey: 'school',
    order: 4,
    variants: [
      sharedVariant({
        slug: 'student',
        en: 'Student or teacher seat',
        ar: 'مقعد طالب أو معلم',
        adult: 18000,
        child: 15000,
        slots: ['08:30'],
        maxPax: 12,
        capacity: 20,
        cutoffMinutes: 1440,
      }),
    ],
    addons: [],
  },
  {
    slug: 'marina-sky-gallery',
    type: 'ticket',
    categorySlug: 'entry-tickets',
    citySlug: 'dubai',
    title: L('Marina sky gallery entry', 'دخول معرض سماء المارينا'),
    summary: L(
      'Timed entry to our harbour-level photography gallery and a shaded viewing deck.',
      'دخول بتوقيت إلى معرض التصوير على مستوى الميناء وسطح مشاهدة مظلل.',
    ),
    description: L(
      'Marina Sky Gallery is a safeAdventures room on the harbour: prints of the coast, a shaded deck, and a staff member who caps the room at the number on your ticket. It is not a third-party tower.',
      'معرض سماء المارينا غرفة لسيف أدفنتشرز على الميناء: مطبوعات للساحل وسطح مظلل وموظف يحد عدد الغرفة بحسب تذكرتكم. ليس برجاً تابعاً لطرف ثالث.',
    ),
    highlights: [
      L('Timed entry so the deck stays uncrowded.', 'دخول بتوقيت ليبقى السطح غير مزدحم.'),
      L('Shade and water on the deck.', 'ظل وماء على السطح.'),
      L('Step-free route from the lobby.', 'مسار بلا درج من الردهة.'),
    ],
    itinerary: [
      {
        title: L('Check in', 'تسجيل الدخول'),
        body: L(
          'Show the QR voucher. Late arrivals wait for the next slot if the room is full.',
          'أظهروا قسيمة رمز الاستجابة. المتأخرون ينتظرون الموعد التالي إذا امتلأت الغرفة.',
        ),
      },
      {
        title: L('Gallery and deck', 'المعرض والسطح'),
        body: L(
          'Stay as long as you like inside your entry window.',
          'ابقوا ما شئتم داخل نافذة الدخول.',
        ),
      },
    ],
    inclusions: [
      L('Timed entry for the people on the voucher.', 'دخول بتوقيت للأشخاص على القسيمة.'),
    ],
    exclusions: [L('Food beyond water.', 'الطعام ما عدا الماء.'), L('Transport.', 'المواصلات.')],
    whatToBring: [
      L('The voucher on your phone.', 'القسيمة على هاتفكم.'),
      L('A hat for the deck.', 'قبعة للسطح.'),
    ],
    importantInfo: [
      L('Last entry is 20 minutes after the slot time.', 'آخر دخول بعد وقت الموعد بعشرين دقيقة.'),
    ],
    safetyStandards: [
      L('Occupancy is capped at the ticketed number.', 'يُحد الإشغال بعدد التذاكر.'),
      L(
        'A staff member stays on the deck while guests are out.',
        'يبقى موظف على السطح طوال وجود الضيوف.',
      ),
    ],
    meetingPoint: {
      lat: 25.08,
      lng: 55.14,
      text: L(
        'Marina Sky Gallery lobby, Dubai Marina promenade',
        'ردهة معرض سماء المارينا، ممشى مرسى دبي',
      ),
    },
    pickupZones: [L('No pickup. The gallery is on the promenade.', 'لا توصيل. المعرض على الممشى.')],
    badges: ['top_rated', 'free_cancellation'],
    durationMinutes: 90,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L('Is this a tower ticket?', 'هل هذه تذكرة برج؟'),
        a: L('No. It is our own harbour gallery and deck.', 'لا. إنه معرضنا وسطحنا على الميناء.'),
      },
    ],
    seoTitle: L('Marina sky gallery timed entry', 'دخول بتوقيت لمعرض سماء المارينا'),
    seoDescription: L(
      'Timed entry to the safeAdventures harbour gallery and shaded deck.',
      'دخول بتوقيت إلى معرض الميناء وسطح الظل من سيف أدفنتشرز.',
    ),
    ratingAvg: 4.6,
    ratingCount: 210,
    featuredGroup: 'attractions',
    imageKey: 'gallery',
    order: 5,
    variants: [
      sharedVariant({
        slug: 'entry',
        en: 'Timed entry',
        ar: 'دخول بتوقيت',
        adult: 15900,
        child: 9900,
        slots: ['10:00', '14:00', '18:00'],
        maxPax: 6,
        capacity: 30,
        cutoffMinutes: 60,
      }),
    ],
    addons: [],
  },
  {
    slug: 'capital-corniche-morning',
    type: 'tour',
    categorySlug: 'city-tours',
    citySlug: 'abu-dhabi',
    title: L('Capital corniche morning', 'صباح كورنيش العاصمة'),
    summary: L(
      'A morning drive and two walks along the Abu Dhabi corniche, with a licensed guide.',
      'قيادة صباحية ومشيان على كورنيش أبوظبي مع مرشد مرخص.',
    ),
    description: L(
      'The morning stays outdoors: a walk on the corniche, a stop for dates and coffee, and a second walk in a shaded garden. We do not enter paid monuments on this product. The guide is licensed and carries the headcount list.',
      'يبقى الصباح في الخارج: مشي على الكورنيش، وتوقف للتمر والقهوة، ومشية ثانية في حديقة مظللة. لا ندخل معالم مدفوعة في هذا المنتج. المرشد مرخص ويحمل قائمة العدّ.',
    ),
    highlights: [
      L('Licensed guide and a written stop list.', 'مرشد مرخص وقائمة توقفات مكتوبة.'),
      L('Shade breaks built into the timing.', 'استراحات ظل مدمجة في التوقيت.'),
      L('Hotel pickup on Abu Dhabi island.', 'توصيل من الفندق في جزيرة أبوظبي.'),
    ],
    itinerary: [
      {
        title: L('Pickup', 'التوصيل'),
        body: L(
          'Named driver, plate sent the evening before.',
          'سائق محدد، وتُرسل اللوحة مساء اليوم السابق.',
        ),
      },
      {
        title: L('Corniche walk', 'مشي الكورنيش'),
        body: L('Forty minutes on the promenade.', 'أربعون دقيقة على الممشى.'),
      },
      {
        title: L('Garden stop', 'توقف الحديقة'),
        body: L('Shade, coffee, and the return.', 'ظل وقهوة ثم العودة.'),
      },
    ],
    inclusions: [
      L('Guide, water, and island hotel pickup.', 'المرشد والماء وتوصيل فنادق الجزيرة.'),
    ],
    exclusions: [L('Monument tickets.', 'تذاكر المعالم.'), L('Lunch.', 'الغداء.')],
    whatToBring: [
      L(
        'Comfortable shoes and a scarf if you want one for the sun.',
        'حذاء مريح ووشاح إذا أردتم واحداً للشمس.',
      ),
    ],
    importantInfo: [
      L(
        'The tour pauses for prayer time. The guide will say where to wait.',
        'تتوقف الجولة لوقت الصلاة. يوضح المرشد مكان الانتظار.',
      ),
    ],
    safetyStandards: safety,
    meetingPoint: {
      lat: 24.476,
      lng: 54.348,
      text: L(
        'Corniche meeting bay, near the public beach steps',
        'رصيف لقاء الكورنيش، قرب درجات الشاطئ العام',
      ),
    },
    pickupZones: [L('Abu Dhabi island hotels', 'فنادق جزيرة أبوظبي')],
    badges: ['bestseller', 'free_cancellation'],
    durationMinutes: 300,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L('Do we enter the palaces?', 'هل ندخل القصور؟'),
        a: L(
          'No. This morning stays on public corniche and garden paths.',
          'لا. يبقى هذا الصباح على الكورنيش العام ومسارات الحديقة.',
        ),
      },
    ],
    seoTitle: L('Abu Dhabi corniche morning tour', 'جولة صباح كورنيش أبوظبي'),
    seoDescription: L(
      'A licensed-guide morning on the Abu Dhabi corniche with shade stops.',
      'صباح مع مرشد مرخص على كورنيش أبوظبي مع توقفات ظل.',
    ),
    ratingAvg: 4.8,
    ratingCount: 73,
    featuredGroup: 'tours',
    imageKey: 'corniche',
    order: 6,
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared tour seat',
        ar: 'مقعد جولة مشترك',
        adult: 29900,
        child: 20900,
        slots: ['09:00'],
        capacity: 8,
      }),
      vehicleVariant({
        slug: 'private',
        en: 'Private guide and car',
        ar: 'مرشد وسيارة خاصة',
        kind: 'private',
        amountMinor: 109900,
        minPax: 2,
        maxPax: 4,
        slots: ['09:00'],
      }),
    ],
    addons: [],
  },
  {
    slug: 'oasis-fort-garden',
    type: 'tour',
    categorySlug: 'city-tours',
    citySlug: 'al-ain',
    title: L('Oasis, fort, and garden day', 'يوم الواحة والحصن والحديقة'),
    summary: L(
      'A full day in Al Ain: oasis paths, an exterior fort stop, and a garden lunch break.',
      'يوم كامل في العين: مسارات الواحة، وتوقف خارج الحصن، واستراحة غداء في الحديقة.',
    ),
    description: L(
      'We drive from Dubai early. The day is walking and looking, with a long shade break at midday. Fort time is outside the walls unless you already hold your own entry. We carry extra water for the oasis paths.',
      'نقود من دبي مبكراً. اليوم مشي ومشاهدة، مع استراحة ظل طويلة عند الظهر. وقت الحصن خارج الأسوار ما لم يكن لديكم دخولكم الخاص. نحمل ماء إضافياً لمسارات الواحة.',
    ),
    highlights: [
      L('Early start so the oasis walk is cool.', 'بداية مبكرة ليكون مشي الواحة ألطف.'),
      L('Midday shade built into the plan.', 'ظل منتصف النهار مدمج في الخطة.'),
      L('Child pacing: the walk can be shortened.', 'إيقاع للأطفال: يمكن تقصير المشي.'),
    ],
    itinerary: [
      {
        title: L('Dubai pickup', 'التوصيل من دبي'),
        body: L('Depart by 7:30.', 'المغادرة في ٧:٣٠.'),
      },
      {
        title: L('Oasis', 'الواحة'),
        body: L(
          'Shaded paths and a guide at the front and back.',
          'مسارات مظللة ومرشد في المقدمة والمؤخرة.',
        ),
      },
      {
        title: L('Return', 'العودة'),
        body: L(
          'Back in Dubai before evening traffic if the roads allow.',
          'العودة إلى دبي قبل زحام المساء إذا سمحت الطرق.',
        ),
      },
    ],
    inclusions: [L('Transport from Dubai, guide, water.', 'النقل من دبي والمرشد والماء.')],
    exclusions: [
      L('Fort interior tickets.', 'تذاكر داخل الحصن.'),
      L('Lunch, which you buy at the garden cafe.', 'الغداء، وتشترونه من مقهى الحديقة.'),
    ],
    whatToBring: [
      L(
        'Hat, comfortable shoes, and a light layer for the bus.',
        'قبعة وحذاء مريح وطبقة خفيفة للحافلة.',
      ),
    ],
    importantInfo: [
      L(
        'The day is long for toddlers. Infants are free but the drive is two hours each way.',
        'اليوم طويل على الأطفال الصغار. الرضع مجاناً لكن القيادة ساعتان في كل اتجاه.',
      ),
    ],
    safetyStandards: safety,
    meetingPoint: {
      lat: 24.216,
      lng: 55.766,
      text: L('Al Ain oasis visitor gate', 'بوابة زوار واحة العين'),
    },
    pickupZones: [
      L('Selected Dubai hotels, listed at checkout.', 'فنادق دبي المحددة، وتظهر عند الدفع.'),
    ],
    badges: ['free_cancellation'],
    durationMinutes: 540,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L('Is entry to the fort included?', 'هل دخول الحصن مشمول؟'),
        a: L(
          'The stop is outside. Interior tickets are not included.',
          'التوقف من الخارج. تذاكر الداخل غير مشمولة.',
        ),
      },
    ],
    seoTitle: L('Al Ain oasis and garden day', 'يوم واحة العين والحديقة'),
    seoDescription: L(
      'A guided Al Ain day with oasis paths, an exterior fort stop, and a shade break.',
      'يوم موجّه في العين مع مسارات الواحة وتوقف خارج الحصن واستراحة ظل.',
    ),
    ratingAvg: 4.7,
    ratingCount: 41,
    featuredGroup: 'tours',
    imageKey: 'oasis',
    order: 7,
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared day seat',
        ar: 'مقعد اليوم المشترك',
        adult: 27900,
        child: 18900,
        slots: ['07:30'],
        capacity: 10,
      }),
    ],
    addons: [],
  },
  {
    slug: 'sharjah-art-quarter-walk',
    type: 'tour',
    categorySlug: 'city-tours',
    citySlug: 'sharjah',
    title: L('Sharjah art quarter walk', 'مشي حي الفنون في الشارقة'),
    summary: L(
      'A three-hour walk through Sharjah’s art quarter with a guide who keeps the group small.',
      'مشي لثلاث ساعات في حي الفنون بالشارقة مع مرشد يُبقي المجموعة صغيرة.',
    ),
    description: L(
      'Studios, courtyards, and a coffee stop. The guide agrees the crossing points before you leave the meeting bay. Museum interiors are optional and not included, so the price stays predictable.',
      'استوديوهات وأفنية وتوقف قهوة. يتفق المرشد على نقاط العبور قبل مغادرة رصيف اللقاء. داخل المتاحف اختياري وغير مشمول، فيبقى السعر واضحاً.',
    ),
    highlights: [
      L('Group capped at eight.', 'المجموعة بحد أقصى ثمانية.'),
      L('Crossings agreed before the walk starts.', 'تُحدد نقاط العبور قبل بدء المشي.'),
      L('Coffee stop in the shade.', 'توقف قهوة في الظل.'),
    ],
    itinerary: [
      {
        title: L('Meet', 'اللقاء'),
        body: L('Count and a map of the stops.', 'العدّ وخريطة التوقفات.'),
      },
      {
        title: L('Quarter', 'الحي'),
        body: L('Courtyards and exterior studios.', 'أفنية واستوديوهات من الخارج.'),
      },
    ],
    inclusions: [L('Guide and water.', 'المرشد والماء.')],
    exclusions: [
      L('Museum tickets and coffee.', 'تذاكر المتاحف والقهوة.'),
      L('Transport from Dubai.', 'النقل من دبي.'),
    ],
    whatToBring: [L('Walking shoes.', 'حذاء مشي.')],
    importantInfo: [
      L(
        'Friday late morning is crowded. The 8:30 slot is calmer.',
        'صباح الجمعة المتأخر مزدحم. موعد ٨:٣٠ أهدأ.',
      ),
    ],
    safetyStandards: [
      L(
        'The guide walks at the back on every street crossing.',
        'يسير المرشد في المؤخرة عند كل عبور شارع.',
      ),
      ...safety.slice(0, 2),
    ],
    meetingPoint: {
      lat: 25.359,
      lng: 55.387,
      text: L('Art quarter meeting bay, Sharjah', 'رصيف اللقاء في حي الفنون، الشارقة'),
    },
    pickupZones: [L('No pickup.', 'لا توصيل.')],
    badges: ['free_cancellation'],
    durationMinutes: 180,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L('Are museums included?', 'هل المتاحف مشمولة؟'),
        a: L(
          'No. The walk stays in courtyards and streets.',
          'لا. يبقى المشي في الأفنية والشوارع.',
        ),
      },
    ],
    seoTitle: L('Sharjah art quarter walking tour', 'جولة مشي في حي الفنون بالشارقة'),
    seoDescription: L(
      'A small-group walk through Sharjah’s art quarter with agreed crossings.',
      'مشي لمجموعة صغيرة في حي الفنون بالشارقة مع نقاط عبور متفق عليها.',
    ),
    ratingAvg: 4.8,
    ratingCount: 35,
    imageKey: 'walk',
    order: 8,
    variants: [
      sharedVariant({
        slug: 'walker',
        en: 'Walker',
        ar: 'مشّاء',
        adult: 14900,
        child: 9900,
        slots: ['08:30', '16:00'],
        maxPax: 4,
        capacity: 8,
        cutoffMinutes: 120,
      }),
    ],
    addons: [],
  },
  {
    slug: 'harbour-lantern-dhow',
    type: 'cruise',
    categorySlug: 'cruise-boat',
    citySlug: 'dubai',
    title: L('Harbour lantern dhow cruise', 'رحلة الداو وفوانيس الميناء'),
    summary: L(
      'An evening harbour cruise with life jackets fitted before boarding and a simple dinner.',
      'رحلة مسائية في الميناء مع سترات نجاة تُقاس قبل الصعود وعشاء بسيط.',
    ),
    description: L(
      'The boat stays inside the harbour. Crew fit life jackets on the pontoon, not after you sit down. Dinner is rice, grilled vegetables, and chicken, with a vegetarian plate if you note it at checkout.',
      'يبقى القارب داخل الميناء. يقيس الطاقم سترات النجاة على الرصيف، لا بعد الجلوس. العشاء رز وخضار مشوية ودجاج، مع طبق نباتي إذا ذكرتموه عند الدفع.',
    ),
    highlights: [
      L('Life jacket fitted before you board.', 'تُقاس سترة النجاة قبل الصعود.'),
      L('Harbour route, not an open-sea crossing.', 'مسار داخل الميناء، وليس عبوراً للبحر المفتوح.'),
      L('Crew count at boarding and at the dock.', 'يعد الطاقم عند الصعود وعند الرصيف.'),
    ],
    itinerary: [
      {
        title: L('Pontoon', 'الرصيف العائم'),
        body: L('Jacket fit and count.', 'قياس السترة والعدّ.'),
      },
      {
        title: L('Cruise', 'الرحلة'),
        body: L(
          'About two hours on the water, then dinner service.',
          'نحو ساعتين على الماء ثم تقديم العشاء.',
        ),
      },
    ],
    inclusions: [
      L('Cruise seat, life jacket, dinner, water.', 'مقعد الرحلة وسترة النجاة والعشاء والماء.'),
    ],
    exclusions: [
      L('Hotel transfer.', 'توصيل الفندق.'),
      L('Premium bow seating unless added.', 'مقاعد المقدمة ما لم تُضف.'),
    ],
    whatToBring: [
      L('A light layer. The deck is breezy after dark.', 'طبقة خفيفة. سطح القارب عاصف بعد المغيب.'),
    ],
    importantInfo: [
      L(
        'We cancel if the harbour master closes the route. You get a full refund.',
        'نلغي إذا أغلق مدير الميناء المسار. تستردون المبلغ كاملاً.',
      ),
    ],
    safetyStandards: [
      L(
        'Jackets are fitted on the pontoon and checked again at the seat.',
        'تُقاس السترات على الرصيف وتُفحص مرة أخرى عند المقعد.',
      ),
      L(
        'Children wear jackets the whole time on deck.',
        'يرتدي الأطفال السترات طوال الوقت على السطح.',
      ),
    ],
    meetingPoint: {
      lat: 25.258,
      lng: 55.3,
      text: L('Lantern dhow pontoon, Dubai Creek harbour side', 'رصيف داو الفوانيس، جهة خور دبي'),
    },
    pickupZones: [L('No pickup.', 'لا توصيل.')],
    badges: ['bestseller', 'free_cancellation'],
    durationMinutes: 150,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L('Is the water rough?', 'هل الماء هائج؟'),
        a: L(
          'The route stays in the harbour. If the harbour closes, we cancel and refund.',
          'يبقى المسار في الميناء. إذا أُغلق الميناء نلغي ونسترد.',
        ),
      },
    ],
    seoTitle: L('Dubai harbour lantern dhow cruise', 'رحلة داو الفوانيس في ميناء دبي'),
    seoDescription: L(
      'An evening harbour dhow with life jackets fitted before boarding.',
      'رحلة داو مسائية في الميناء مع سترات نجاة تُقاس قبل الصعود.',
    ),
    ratingAvg: 4.7,
    ratingCount: 98,
    featuredGroup: 'attractions',
    imageKey: 'dhow',
    order: 9,
    variants: [
      sharedVariant({
        slug: 'deck',
        en: 'Deck seat',
        ar: 'مقعد على السطح',
        adult: 19900,
        child: 12900,
        slots: ['19:00'],
        maxPax: 6,
        capacity: 24,
        cutoffMinutes: 120,
      }),
    ],
    addons: [
      {
        slug: 'bow',
        name: L('Bow seating upgrade', 'ترقية مقعد المقدمة'),
        priceMinor: 5000,
        perPax: true,
        maxQty: 1,
      },
    ],
  },
  {
    slug: 'dune-lagoon-water-park',
    type: 'park',
    categorySlug: 'waterparks',
    citySlug: 'dubai',
    title: L('Dune Lagoon water park day', 'يوم حديقة ديون لاجون المائية'),
    summary: L(
      'A full-day ticket to Dune Lagoon, the water park in this sample catalog.',
      'تذكرة يوم كامل إلى ديون لاجون، الحديقة المائية في هذا الكتالوج التجريبي.',
    ),
    description: L(
      'Dune Lagoon is a fictional park used so this sample never borrows another operator’s name. The ticket is timed at the gate, lockers are optional, and children under 12 need an adult in the water with them.',
      'ديون لاجون حديقة تخيلية كي لا يستعير هذا النموذج اسم مشغّل آخر. التذكرة بتوقيت عند البوابة، والخزائن اختيارية، والأطفال دون ١٢ يحتاجون بالغاً معهم في الماء.',
    ),
    highlights: [
      L('Adult in the water with anyone under 12.', 'بالغ في الماء مع كل من هم دون ١٢.'),
      L('Gate staff check the voucher and the headcount.', 'يفحص موظفو البوابة القسيمة والعدد.'),
      L(
        'Re-entry is not allowed, so the gate stays accurate.',
        'لا يُسمح بإعادة الدخول، فتبقى البوابة دقيقة.',
      ),
    ],
    itinerary: [
      {
        title: L('Gate', 'البوابة'),
        body: L('Voucher scan and a wristband.', 'مسح القسيمة وسوار.'),
      },
      {
        title: L('Park', 'الحديقة'),
        body: L(
          'Stay until close. The ticket is not hourly.',
          'ابقوا حتى الإغلاق. التذكرة ليست بالساعة.',
        ),
      },
    ],
    inclusions: [L('Full-day entry.', 'دخول ليوم كامل.')],
    exclusions: [L('Lockers, meals, and transport.', 'الخزائن والوجبات والمواصلات.')],
    whatToBring: [
      L(
        'Swimwear, a towel, and reef-safe sunscreen if you have it.',
        'ملابس سباحة ومنشفة وواقي شمس آمن للشعاب إن توفر.',
      ),
    ],
    importantInfo: [
      L(
        'Height rules are posted at each slide and enforced by attendants.',
        'قواعد الطول معلقة عند كل زحليقة ويلتزم بها المشرفون.',
      ),
    ],
    safetyStandards: [
      L(
        'Attendants can stop a slide when the catch pool is busy.',
        'يمكن للمشرفين إيقاف الزحليقة عندما يزدحم حوض الاستقبال.',
      ),
      L('Children under 12 need an adult in the water.', 'الأطفال دون ١٢ يحتاجون بالغاً في الماء.'),
    ],
    meetingPoint: {
      lat: 25.05,
      lng: 55.2,
      text: L('Dune Lagoon gate, Dubai', 'بوابة ديون لاجون، دبي'),
    },
    pickupZones: [L('No pickup.', 'لا توصيل.')],
    badges: ['free_cancellation'],
    durationMinutes: 480,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L('Can we leave and come back?', 'هل يمكننا الخروج والعودة؟'),
        a: L('No. The day ticket is single entry.', 'لا. تذكرة اليوم دخول واحد.'),
      },
    ],
    seoTitle: L('Dune Lagoon water park ticket', 'تذكرة حديقة ديون لاجون المائية'),
    seoDescription: L(
      'A full-day sample water park ticket with adult supervision rules.',
      'تذكرة يوم كامل لحديقة مائية تجريبية مع قواعد إشراف البالغين.',
    ),
    ratingAvg: 4.5,
    ratingCount: 140,
    featuredGroup: 'attractions',
    imageKey: 'lagoon',
    order: 10,
    variants: [
      sharedVariant({
        slug: 'day',
        en: 'Day ticket',
        ar: 'تذكرة يوم',
        adult: 22900,
        child: 16900,
        slots: ['10:00'],
        maxPax: 6,
        capacity: 40,
        cutoffMinutes: 60,
      }),
    ],
    addons: [
      { slug: 'locker', name: L('Locker', 'خزينة'), priceMinor: 3000, perPax: false, maxQty: 2 },
    ],
  },
  {
    slug: 'dxb-private-transfer',
    type: 'transfer',
    categorySlug: 'transfers',
    citySlug: 'dubai',
    title: L('DXB private airport transfer', 'توصيل خاص من مطار دبي'),
    summary: L(
      'A private car from Dubai International to your hotel, with the driver name sent ahead.',
      'سيارة خاصة من مطار دبي الدولي إلى فندقكم، مع إرسال اسم السائق مسبقاً.',
    ),
    description: L(
      'One vehicle, one booking. The driver waits 45 minutes after landing at no extra charge. You get the name and plate the evening before, or within an hour of a same-day booking when the slot is still open. Child seats are an add-on and are fitted before you reach the car.',
      'مركبة واحدة لحجز واحد. ينتظر السائق ٤٥ دقيقة بعد الهبوط دون رسوم إضافية. يصلكم الاسم واللوحة مساء اليوم السابق، أو خلال ساعة من الحجز في اليوم نفسه إذا كان الموعد ما زال مفتوحاً. مقاعد الأطفال إضافة وتُثبت قبل وصولكم إلى السيارة.',
    ),
    highlights: [
      L('Driver name and plate before you land.', 'اسم السائق واللوحة قبل الهبوط.'),
      L('45 minutes of waiting included.', '٤٥ دقيقة انتظار مشمولة.'),
      L(
        'Child seat fitted before pickup when you add it.',
        'يُثبت مقعد الطفل قبل التوصيل عند إضافته.',
      ),
    ],
    itinerary: [
      {
        title: L('Arrivals', 'الوصول'),
        body: L(
          'The driver meets you at the stated arrivals door.',
          'يقابلكم السائق عند باب الوصول المحدد.',
        ),
      },
      {
        title: L('Hotel', 'الفندق'),
        body: L(
          'Drop-off at the door. The driver confirms you are inside.',
          'إنزال عند الباب. يتأكد السائق من دخولكم.',
        ),
      },
    ],
    inclusions: [
      L(
        'Private car for up to four seats, 45 minutes waiting, water.',
        'سيارة خاصة حتى أربعة مقاعد، و٤٥ دقيقة انتظار، وماء.',
      ),
    ],
    exclusions: [
      L('Extra stops.', 'توقفات إضافية.'),
      L('Child seat unless added.', 'مقعد الطفل ما لم يُضف.'),
    ],
    whatToBring: [
      L('Your flight number in the special requests box.', 'رقم الرحلة في خانة الطلبات الخاصة.'),
    ],
    importantInfo: [
      L(
        'Choose the slot closest to your landing time. Cutoff is three hours before the slot.',
        'اختاروا الموعد الأقرب لوقت الهبوط. الإغلاق قبل الموعد بثلاث ساعات.',
      ),
    ],
    safetyStandards: [
      L('Cars are licensed for passenger transport.', 'السيارات مرخصة لنقل الركاب.'),
      L(
        'Child seats are fitted by the driver, not left in the boot.',
        'يثبت السائق مقاعد الأطفال، ولا تُترك في الصندوق.',
      ),
    ],
    meetingPoint: {
      lat: 25.253,
      lng: 55.365,
      text: L(
        'DXB arrivals door, sent with your driver details',
        'باب الوصول في مطار دبي، ويُرسل مع بيانات السائق',
      ),
    },
    pickupZones: [
      L('Dubai International arrivals', 'الوصول في مطار دبي الدولي'),
      L('Drop-off: Dubai hotels', 'الإنزال: فنادق دبي'),
    ],
    badges: ['top_rated', 'instant'],
    durationMinutes: 60,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: {
      kind: 'free_until_hours',
      hours: 12,
      summary: L(
        'Free cancellation until 12 hours before the pickup slot.',
        'إلغاء مجاني حتى ١٢ ساعة قبل موعد التوصيل.',
      ),
    },
    faqs: [
      {
        q: L('What if the flight is late?', 'ماذا لو تأخرت الرحلة؟'),
        a: L(
          'Send the flight number. Waiting of 45 minutes after landing is included.',
          'أرسلوا رقم الرحلة. انتظار ٤٥ دقيقة بعد الهبوط مشمول.',
        ),
      },
    ],
    seoTitle: L('Private Dubai airport transfer', 'توصيل خاص من مطار دبي'),
    seoDescription: L(
      'A private DXB pickup with the driver name sent ahead and a child seat add-on.',
      'توصيل خاص من مطار دبي مع إرسال اسم السائق مسبقاً وإضافة مقعد طفل.',
    ),
    ratingAvg: 4.9,
    ratingCount: 188,
    imageKey: 'transfer',
    order: 11,
    variants: [
      vehicleVariant({
        slug: 'car',
        en: 'Private car',
        ar: 'سيارة خاصة',
        kind: 'private',
        amountMinor: 18900,
        minPax: 1,
        maxPax: 4,
        slots: ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'],
        capacity: 8,
      }),
    ],
    addons: [
      {
        slug: 'seat',
        name: L('Child seat', 'مقعد طفل'),
        priceMinor: 4000,
        perPax: false,
        maxQty: 2,
      },
    ],
  },
  {
    slug: 'friday-falcon-meet',
    type: 'event',
    categorySlug: 'sports-events',
    citySlug: 'dubai',
    title: L('Friday falcon and heritage meet', 'لقاء الجمعة للصقارة والتراث'),
    summary: L(
      'A small morning with a licensed handler. The booking is confirmed only after the handler accepts.',
      'صباح صغير مع مدرّب مرخص. يُؤكد الحجز فقط بعد قبول المدرّب.',
    ),
    description: L(
      'You do not handle birds unless the handler invites you, and you never take a bird from the glove yourself. The meet is outdoors, capped at ten guests, and confirmed on request so the handler can refuse a date that is too hot or too windy.',
      'لا تلمسون الطيور ما لم يدعُكم المدرّب، ولا تأخذون طائراً من القفاز بأنفسكم. اللقاء في الخارج، بحد عشرة ضيوف، ويُؤكد عند الطلب ليتمكن المدرّب من رفض يوم شديد الحرارة أو الرياح.',
    ),
    highlights: [
      L('Handler accepts the date before you are confirmed.', 'يقبل المدرّب التاريخ قبل تأكيدكم.'),
      L('Guests do not take birds from the glove.', 'لا يأخذ الضيوف الطيور من القفاز.'),
      L('Shade and water on site.', 'ظل وماء في الموقع.'),
    ],
    itinerary: [
      {
        title: L('Request', 'الطلب'),
        body: L(
          'We email you when the handler accepts. Payment is taken at checkout and refunded if the date is refused.',
          'نراسلكم عندما يقبل المدرّب. يُحصّل الدفع عند إتمام الحجز ويُسترد إذا رُفض التاريخ.',
        ),
      },
      {
        title: L('Meet', 'اللقاء'),
        body: L('A talk, a flight demonstration, and questions.', 'حديث وعرض طيران وأسئلة.'),
      },
    ],
    inclusions: [L('Handler, shade, and water.', 'المدرّب والظل والماء.')],
    exclusions: [L('Transport.', 'المواصلات.'), L('Photographs that use a flash.', 'الصور بفلاش.')],
    whatToBring: [
      L(
        'Closed shoes and neutral clothing. Avoid loose scarves.',
        'حذاء مغلق وملابس محايدة. تجنبوا الأوشحة الفضفاضة.',
      ),
    ],
    importantInfo: [
      L(
        'This product is on request. You will see “paid, awaiting confirmation” until the handler accepts.',
        'هذا المنتج عند الطلب. ستظهر حالة «مدفوع وبانتظار التأكيد» حتى يقبل المدرّب.',
      ),
    ],
    safetyStandards: [
      L('Only the handler flies the birds.', 'المدرّب وحده يطيّر الطيور.'),
      L('A glove is never handed to a guest.', 'لا يُسلَّم القفاز لضيف.'),
    ],
    meetingPoint: {
      lat: 25.1,
      lng: 55.45,
      text: L(
        'Heritage field, Al Marmoom edge, pin sent after confirmation',
        'حقل التراث، طرف المرموم، يُرسل الموقع بعد التأكيد',
      ),
    },
    pickupZones: [L('No pickup.', 'لا توصيل.')],
    badges: ['top_rated'],
    durationMinutes: 120,
    languages: ['en', 'ar'],
    confirmationType: 'on_request',
    cancellation: {
      kind: 'non_refundable',
      summary: L(
        'Non-refundable once the handler has accepted. Refused dates are refunded in full.',
        'غير قابل للاسترداد بعد قبول المدرّب. التواريخ المرفوضة تُسترد كاملة.',
      ),
    },
    faqs: [
      {
        q: L('Will I hold a falcon?', 'هل سأحمل صقراً؟'),
        a: L('No. The handler keeps the glove.', 'لا. يحتفظ المدرّب بالقفاز.'),
      },
    ],
    seoTitle: L('Friday falcon heritage meet', 'لقاء تراث الصقارة يوم الجمعة'),
    seoDescription: L(
      'A small on-request morning with a licensed falcon handler.',
      'صباح صغير عند الطلب مع مدرّب صقور مرخص.',
    ),
    ratingAvg: 4.8,
    ratingCount: 19,
    imageKey: 'falcon',
    order: 12,
    variants: [
      sharedVariant({
        slug: 'guest',
        en: 'Guest place',
        ar: 'مكان ضيف',
        adult: 9900,
        child: 6900,
        slots: ['08:00'],
        maxPax: 4,
        capacity: 10,
        cutoffMinutes: 1440,
      }),
    ],
    addons: [],
  },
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
