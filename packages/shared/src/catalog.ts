import type { CancellationPolicy } from './cancellation';
import type { Localized, ProductType } from './constants';
import type { PriceRule } from './pricing';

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
  featuredGroup?: 'desert' | 'chauffeur';
  /** Photo in apps/web/public/images/<imageKey>.jpg */
  imageKey: string;
  /** Chauffeur products only. */
  vehicle?: {
    model: Localized;
    className: Localized;
    seats: number;
    luggage: number;
    /** Package prices shown on the car card. */
    fiveHoursMinor: number;
    tenHoursMinor: number;
    outsideDubaiMinor: number;
  };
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
  { slug: 'sharjah', name: L('Sharjah', 'الشارقة') },
];

export const seedCategories: SeedCategory[] = [
  {
    slug: 'desert-safaris',
    group: 'desert',
    order: 1,
    name: L('Desert safaris', 'سفاري الصحراء'),
    description: L(
      'Evening and morning safaris, private camps, buggies, and camel treks in the Dubai desert, each with a safety briefing.',
      'سفاري مسائي وصباحي ومخيمات خاصة وباغي ورحلات جمال في صحراء دبي، مع إحاطة سلامة في كل رحلة.',
    ),
  },
  {
    slug: 'car-with-driver',
    group: 'chauffeur',
    order: 2,
    name: L('Rent a car with driver', 'استئجار سيارة مع سائق'),
    description: L(
      'Chauffeur-driven sedans, SUVs, vans, and minibuses in 5 or 10 hour packages, or a driver for your own car.',
      'سيارات سيدان ودفع رباعي وفانات وحافلات صغيرة مع سائق بباقات ٥ أو ١٠ ساعات، أو سائق لسيارتك الخاصة.',
    ),
  },
];

const bringDesert = [
  L('Closed shoes with a heel strap.', 'حذاء مغلق بحزام للكعب.'),
  L('A light layer for the air-conditioned ride back.', 'طبقة خفيفة لطريق العودة في التكييف.'),
  L('Any personal medicine in its original pack.', 'أي دواء شخصي في علبته الأصلية.'),
  L('Sunglasses. We carry spare water.', 'نظارات شمس. نوفر ماء إضافياً.'),
];

const dubaiCentre = {
  lat: 25.1972,
  lng: 55.2744,
  text: L(
    'Pickup at your address, hotel, or the airport anywhere in Dubai. The driver calls on arrival.',
    'الاستلام من عنوانك أو فندقك أو المطار في أي مكان في دبي. يتصل السائق عند الوصول.',
  ),
};

const pickupSlots = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];

const chauffeurSafety = [
  L(
    'UAE-licensed drivers with background checks.',
    'سائقون مرخّصون في الإمارات مع التحقق من الخلفية.',
  ),
  L(
    'Vehicles serviced on schedule and fully insured.',
    'مركبات تخضع للصيانة الدورية ومؤمّنة بالكامل.',
  ),
  L('Child seats on request at no charge.', 'مقاعد أطفال عند الطلب دون رسوم.'),
];

const chauffeurBring = [
  L(
    'Your pickup address and a reachable phone number.',
    'عنوان الاستلام ورقم هاتف يمكن الوصول إليه.',
  ),
  L('Flight number for airport pickups.', 'رقم الرحلة عند الاستلام من المطار.'),
];

const chauffeurSteps = [
  {
    title: L('Book online', 'احجز عبر الإنترنت'),
    body: L('Pick the package, date, and pickup time.', 'اختر الباقة والتاريخ ووقت الاستلام.'),
  },
  {
    title: L('Driver details', 'بيانات السائق'),
    body: L(
      'Name, photo, and plate sent 12 hours ahead.',
      'الاسم والصورة ورقم اللوحة قبل ١٢ ساعة.',
    ),
  },
  {
    title: L('Pickup', 'الاستلام'),
    body: L(
      'The driver waits 15 minutes free, 60 at the airport.',
      'ينتظر السائق ١٥ دقيقة مجاناً، و٦٠ دقيقة في المطار.',
    ),
  },
  {
    title: L('Your day', 'يومك'),
    body: L('Stops as you like within the hours booked.', 'توقفات كما تشاء ضمن الساعات المحجوزة.'),
  },
];

const outsideDubai = (priceMinor: number): SeedAddon => ({
  slug: 'outside-dubai',
  name: L(
    'Trips outside Dubai (Abu Dhabi, Sharjah, Al Ain)',
    'رحلات خارج دبي (أبوظبي، الشارقة، العين)',
  ),
  priceMinor,
  perPax: false,
  maxQty: 1,
});

function chauffeurProduct(o: {
  slug: string;
  order: number;
  imageKey: string;
  en: string;
  ar: string;
  modelEn: string;
  modelAr: string;
  classEn: string;
  classAr: string;
  seats: number;
  luggage: number;
  fiveHours: number;
  tenHours: number;
  extraHour: number;
  outsideDubai: number;
  fleet: number;
  rating: number;
  reviews: number;
  badges: string[];
}): SeedProduct {
  return {
    slug: o.slug,
    type: 'chauffeur',
    categorySlug: 'car-with-driver',
    citySlug: 'dubai',
    title: L(o.en, o.ar),
    summary: L(
      `${o.modelEn} or similar. Up to ${o.seats} passengers and ${o.luggage} bags, with a uniformed driver, fuel, and tolls inside Dubai included.`,
      `${o.modelAr} أو ما يماثلها. حتى ${o.seats} ركاب و${o.luggage} حقائب، مع سائق بزي رسمي والوقود ورسوم الطرق داخل دبي.`,
    ),
    description: L(
      `${/^[aeiou]/i.test(o.classEn) ? 'An' : 'A'} ${o.classEn.toLowerCase()} with a professional driver for airport runs, meetings, shopping, or a day around the city. Choose a 5 or 10 hour package; extra hours are added at a fixed hourly rate.`,
      `${o.classAr} مع سائق محترف لرحلات المطار والاجتماعات والتسوق أو يوم في المدينة. اختر باقة ٥ أو ١٠ ساعات؛ تُضاف الساعات الإضافية بسعر ثابت.`,
    ),
    highlights: [
      L('Fixed price, no meter.', 'سعر ثابت دون عداد.'),
      L('Free 60 minute wait at the airport.', 'انتظار مجاني ٦٠ دقيقة في المطار.'),
      L('Water and phone chargers in every car.', 'ماء وشواحن هواتف في كل سيارة.'),
    ],
    itinerary: chauffeurSteps,
    inclusions: [
      L('Uniformed, licensed driver.', 'سائق مرخّص بزي رسمي.'),
      L('Fuel and Salik tolls inside Dubai.', 'الوقود ورسوم سالك داخل دبي.'),
      L('Bottled water and Wi-Fi.', 'مياه معبأة وإنترنت لاسلكي.'),
    ],
    exclusions: [
      L('Parking fees at venues.', 'رسوم المواقف في الأماكن.'),
      L('Trips outside Dubai unless the option is added.', 'الرحلات خارج دبي ما لم يُضف الخيار.'),
    ],
    whatToBring: chauffeurBring,
    importantInfo: [
      L(
        'Photos show the vehicle class; the exact model may differ.',
        'تعرض الصور فئة المركبة وقد يختلف الطراز بالتحديد.',
      ),
    ],
    safetyStandards: chauffeurSafety,
    meetingPoint: dubaiCentre,
    pickupZones: [
      L(
        'Anywhere in Dubai, including DXB and DWC airports',
        'أي مكان في دبي بما في ذلك مطاري دبي وآل مكتوم',
      ),
    ],
    badges: o.badges,
    durationMinutes: 300,
    languages: ['en', 'ar', 'hi', 'ur'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: [
      {
        q: L('What if I need more time?', 'ماذا لو احتجت وقتاً أطول؟'),
        a: L(
          'Add extra hours at checkout, or tell the driver on the day and pay the hourly rate.',
          'أضف ساعات إضافية عند الدفع، أو أخبر السائق في اليوم نفسه وادفع السعر بالساعة.',
        ),
      },
      {
        q: L('Is the airport waiting time free?', 'هل وقت الانتظار في المطار مجاني؟'),
        a: L(
          'Yes, the first 60 minutes after landing are free.',
          'نعم، أول ٦٠ دقيقة بعد الهبوط مجانية.',
        ),
      },
    ],
    seoTitle: L(`${o.en} in Dubai`, `${o.ar} في دبي`),
    seoDescription: L(
      `${o.modelEn} or similar with a professional driver in Dubai. 5 and 10 hour packages.`,
      `${o.modelAr} مع سائق محترف في دبي. باقات ٥ و١٠ ساعات.`,
    ),
    ratingAvg: o.rating,
    ratingCount: o.reviews,
    featuredGroup: 'chauffeur',
    imageKey: o.imageKey,
    order: o.order,
    vehicle: {
      model: L(o.modelEn, o.modelAr),
      className: L(o.classEn, o.classAr),
      seats: o.seats,
      luggage: o.luggage,
      fiveHoursMinor: o.fiveHours,
      tenHoursMinor: o.tenHours,
      outsideDubaiMinor: o.outsideDubai,
    },
    variants: [
      vehicleVariant({
        slug: '5h',
        en: '5 hours',
        ar: '٥ ساعات',
        kind: 'private',
        amountMinor: o.fiveHours,
        minPax: 1,
        maxPax: o.seats,
        slots: pickupSlots,
        capacity: o.fleet,
      }),
      vehicleVariant({
        slug: '10h',
        en: '10 hours',
        ar: '١٠ ساعات',
        kind: 'private',
        amountMinor: o.tenHours,
        minPax: 1,
        maxPax: o.seats,
        slots: pickupSlots,
        capacity: o.fleet,
      }),
    ],
    addons: [
      {
        slug: 'extra-hour',
        name: L('Extra hour', 'ساعة إضافية'),
        priceMinor: o.extraHour,
        perPax: false,
        maxQty: 5,
      },
      outsideDubai(o.outsideDubai),
    ],
  };
}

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
    imageKey: 'dune-bashing',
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
  chauffeurProduct({
    slug: 'executive-sedan-with-driver',
    order: 10,
    imageKey: 'sedan',
    en: 'Lexus ES 300h with driver',
    ar: 'لكزس ES 300h مع سائق',
    modelEn: 'Lexus ES 300h',
    modelAr: 'لكزس ES 300h',
    classEn: 'Executive sedan',
    classAr: 'سيدان تنفيذية',
    seats: 4,
    luggage: 3,
    fiveHours: 35000,
    tenHours: 60000,
    extraHour: 7000,
    outsideDubai: 10000,
    fleet: 6,
    rating: 4.8,
    reviews: 212,
    badges: ['bestseller', 'free_cancellation'],
  }),
  chauffeurProduct({
    slug: 'first-class-sedan-with-driver',
    order: 11,
    imageKey: 's-class',
    en: 'Mercedes-Benz S-Class with driver',
    ar: 'مرسيدس-بنز الفئة S مع سائق',
    modelEn: 'Mercedes-Benz S-Class',
    modelAr: 'مرسيدس-بنز الفئة S',
    classEn: 'Luxury sedan',
    classAr: 'سيدان فاخرة',
    seats: 4,
    luggage: 3,
    fiveHours: 90000,
    tenHours: 150000,
    extraHour: 18000,
    outsideDubai: 20000,
    fleet: 3,
    rating: 4.9,
    reviews: 87,
    badges: ['top_rated', 'free_cancellation'],
  }),
  chauffeurProduct({
    slug: 'bmw-7-series-with-driver',
    order: 12,
    imageKey: 'bmw',
    en: 'BMW 7 Series with driver',
    ar: 'بي إم دبليو الفئة السابعة مع سائق',
    modelEn: 'BMW 7 Series',
    modelAr: 'بي إم دبليو الفئة السابعة',
    classEn: 'Luxury sedan',
    classAr: 'سيدان فاخرة',
    seats: 4,
    luggage: 3,
    fiveHours: 85000,
    tenHours: 140000,
    extraHour: 17000,
    outsideDubai: 20000,
    fleet: 2,
    rating: 4.8,
    reviews: 41,
    badges: ['free_cancellation'],
  }),
  chauffeurProduct({
    slug: 'luxury-suv-with-driver',
    order: 13,
    imageKey: 'suv',
    en: 'Cadillac Escalade with driver',
    ar: 'كاديلاك إسكاليد مع سائق',
    modelEn: 'Cadillac Escalade',
    modelAr: 'كاديلاك إسكاليد',
    classEn: 'Luxury SUV',
    classAr: 'دفع رباعي فاخرة',
    seats: 6,
    luggage: 5,
    fiveHours: 70000,
    tenHours: 110000,
    extraHour: 14000,
    outsideDubai: 15000,
    fleet: 4,
    rating: 4.8,
    reviews: 129,
    badges: ['free_cancellation'],
  }),
  chauffeurProduct({
    slug: 'business-van-with-driver',
    order: 14,
    imageKey: 'van',
    en: 'Mercedes-Benz V-Class with driver',
    ar: 'مرسيدس-بنز الفئة V مع سائق',
    modelEn: 'Mercedes-Benz V-Class',
    modelAr: 'مرسيدس-بنز الفئة V',
    classEn: 'Luxury van',
    classAr: 'فان فاخر',
    seats: 7,
    luggage: 6,
    fiveHours: 40000,
    tenHours: 70000,
    extraHour: 8000,
    outsideDubai: 15000,
    fleet: 4,
    rating: 4.7,
    reviews: 96,
    badges: ['free_cancellation'],
  }),
  chauffeurProduct({
    slug: 'hyundai-staria-with-driver',
    order: 15,
    imageKey: 'staria',
    en: 'Hyundai Staria with driver',
    ar: 'هيونداي ستاريا مع سائق',
    modelEn: 'Hyundai Staria',
    modelAr: 'هيونداي ستاريا',
    classEn: 'Economy MPV',
    classAr: 'حافلة عائلية اقتصادية',
    seats: 7,
    luggage: 5,
    fiveHours: 30000,
    tenHours: 50000,
    extraHour: 6000,
    outsideDubai: 10000,
    fleet: 5,
    rating: 4.7,
    reviews: 64,
    badges: ['free_cancellation'],
  }),
  chauffeurProduct({
    slug: 'minibus-with-driver',
    order: 16,
    imageKey: 'sprinter',
    en: 'Mercedes-Benz Sprinter with driver',
    ar: 'مرسيدس-بنز سبرينتر مع سائق',
    modelEn: 'Mercedes-Benz Sprinter',
    modelAr: 'مرسيدس-بنز سبرينتر',
    classEn: 'Luxury minibus',
    classAr: 'حافلة صغيرة فاخرة',
    seats: 14,
    luggage: 12,
    fiveHours: 60000,
    tenHours: 95000,
    extraHour: 12000,
    outsideDubai: 20000,
    fleet: 2,
    rating: 4.6,
    reviews: 38,
    badges: ['free_cancellation'],
  }),
  chauffeurProduct({
    slug: 'toyota-coaster-with-driver',
    order: 17,
    imageKey: 'coaster',
    en: 'Toyota Coaster with driver',
    ar: 'تويوتا كوستر مع سائق',
    modelEn: 'Toyota Coaster',
    modelAr: 'تويوتا كوستر',
    classEn: 'Economy bus',
    classAr: 'حافلة اقتصادية',
    seats: 22,
    luggage: 15,
    fiveHours: 70000,
    tenHours: 110000,
    extraHour: 13000,
    outsideDubai: 25000,
    fleet: 2,
    rating: 4.6,
    reviews: 27,
    badges: ['free_cancellation'],
  }),
  {
    slug: 'driver-for-your-car',
    type: 'chauffeur',
    categorySlug: 'car-with-driver',
    citySlug: 'dubai',
    title: L('Driver for your own car', 'سائق لسيارتك الخاصة'),
    summary: L(
      'A licensed, uniformed driver for your own car, by the hour. Confirmed once we have checked your car insurance covers a hired driver.',
      'سائق مرخّص بزي رسمي لسيارتك الخاصة بالساعة. يُؤكَّد الحجز بعد التحقق من أن تأمين سيارتك يغطي سائقاً مستأجراً.',
    ),
    description: L(
      'Keep your own car and let one of our drivers take the wheel: school runs, a long day of meetings, an evening out, or a drive to Abu Dhabi. Bookings are on request because we confirm your insurance and match a driver who knows your car type.',
      'احتفظ بسيارتك ودع أحد سائقينا يتولى القيادة: توصيل المدرسة أو يوم طويل من الاجتماعات أو سهرة أو رحلة إلى أبوظبي. الحجز عند الطلب لأننا نتحقق من التأمين ونختار سائقاً يعرف نوع سيارتك.',
    ),
    highlights: [
      L(
        'UAE-licensed, background-checked drivers.',
        'سائقون مرخّصون في الإمارات وتم التحقق من خلفياتهم.',
      ),
      L('Automatic and manual cars.', 'سيارات أوتوماتيكية ويدوية.'),
      L('3, 5, or 10 hour blocks.', 'باقات ٣ أو ٥ أو ١٠ ساعات.'),
    ],
    itinerary: chauffeurSteps,
    inclusions: [
      L('Licensed driver in uniform.', 'سائق مرخّص بزي رسمي.'),
      L('Driver details sent 12 hours ahead.', 'إرسال بيانات السائق قبل ١٢ ساعة.'),
    ],
    exclusions: [
      L('Fuel, Salik tolls, and parking for your car.', 'الوقود ورسوم سالك والمواقف لسيارتك.'),
      L('Insurance cover for a hired driver.', 'تغطية التأمين لسائق مستأجر.'),
    ],
    whatToBring: chauffeurBring,
    importantInfo: [
      L(
        'Your car insurance must cover any licensed driver.',
        'يجب أن يغطي تأمين سيارتك أي سائق مرخّص.',
      ),
    ],
    safetyStandards: chauffeurSafety,
    meetingPoint: dubaiCentre,
    pickupZones: [L('Anywhere in Dubai', 'أي مكان في دبي')],
    badges: ['free_cancellation'],
    durationMinutes: 180,
    languages: ['en', 'ar', 'hi', 'ur'],
    confirmationType: 'on_request',
    cancellation: freeDay,
    faqs: [
      {
        q: L('Can the driver go outside Dubai?', 'هل يمكن للسائق الخروج من دبي؟'),
        a: L(
          'Yes. Add the outside-Dubai option and tell us the destination at checkout.',
          'نعم. أضف خيار خارج دبي وأخبرنا بالوجهة عند الدفع.',
        ),
      },
    ],
    seoTitle: L('Hire a driver for your own car in Dubai', 'استأجر سائقاً لسيارتك في دبي'),
    seoDescription: L(
      'Licensed drivers for your own car in Dubai, by the hour.',
      'سائقون مرخّصون لسيارتك الخاصة في دبي بالساعة.',
    ),
    ratingAvg: 4.8,
    ratingCount: 153,
    featuredGroup: 'chauffeur',
    imageKey: 'chauffeur',
    order: 18,
    variants: [
      vehicleVariant({
        slug: '3h',
        en: '3 hours',
        ar: '٣ ساعات',
        kind: 'private',
        amountMinor: 18000,
        minPax: 1,
        maxPax: 7,
        slots: pickupSlots,
        capacity: 10,
      }),
      vehicleVariant({
        slug: '5h',
        en: '5 hours',
        ar: '٥ ساعات',
        kind: 'private',
        amountMinor: 27500,
        minPax: 1,
        maxPax: 7,
        slots: pickupSlots,
        capacity: 10,
      }),
      vehicleVariant({
        slug: '10h',
        en: '10 hours',
        ar: '١٠ ساعات',
        kind: 'private',
        amountMinor: 45000,
        minPax: 1,
        maxPax: 7,
        slots: pickupSlots,
        capacity: 10,
      }),
    ],
    addons: [outsideDubai(15000)],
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
