import type { Localized } from './constants';
import type { SafariCardInfo, SeedAddon, SeedProduct, SeedVariant } from './catalog';
import { L, bringDesert, freeDay, safety, sharedVariant, vehicleVariant } from './catalog-kit';

/** English and Arabic, in that order. */
type T = [string, string];
const loc = (pair: T): Localized => L(pair[0], pair[1]);

const pickupPoint = {
  lat: 25.1972,
  lng: 55.2744,
  text: L(
    'Pickup from your hotel or home in Dubai. The driver messages you the evening before with the exact time.',
    'الاستلام من فندقك أو منزلك في دبي. يرسل لك السائق الموعد الدقيق مساء اليوم السابق.',
  ),
};

const dubaiZones = [
  L('Hotels and homes across Dubai', 'الفنادق والمنازل في جميع أنحاء دبي'),
  L('Sharjah and Ajman for a small extra charge', 'الشارقة وعجمان مقابل رسوم إضافية بسيطة'),
];

/** Chips used on the desert cards. */
const tag = {
  pickup: L('Hotel pickup', 'توصيل من الفندق'),
  privatePickup: L('Private hotel pickup', 'توصيل خاص من الفندق'),
  duneDrive: L('Dune drive', 'قيادة على الكثبان'),
  sandboarding: L('Sandboarding', 'تزلج على الرمال'),
  camel: L('Camel ride', 'ركوب الجمل'),
  bbq: L('BBQ dinner', 'عشاء شواء'),
  breakfast: L('Breakfast', 'فطور'),
  private4x4: L('Private 4×4', 'سيارة دفع رباعي خاصة'),
  privateTour: L('Private tour', 'جولة خاصة'),
  min60: L('60 mins drive', '٦٠ دقيقة قيادة'),
  helmet: L('Helmet and goggles', 'خوذة ونظارات'),
  shows: (count: number) => L(`${count} live shows`, `${count} عروض حية`),
};

const basis = {
  person: L('Per person · shared 4×4', 'للشخص · سيارة دفع رباعي مشتركة'),
  personOnly: L('Per person', 'للشخص'),
  car: L('Per car · up to 6 guests', 'للسيارة · حتى ٦ ضيوف'),
  buggy2: L('Per buggy · 2 guests', 'للباغي · ضيفان'),
  buggy4: L('Per buggy · up to 4 guests', 'للباغي · حتى ٤ ضيوف'),
  rider: L('Per rider', 'لكل سائق'),
  couple: L('Per couple', 'للزوجين'),
  tent: L('Per tent · up to 3 guests', 'للخيمة · حتى ٣ ضيوف'),
  setup: L('Per setup · up to 10 guests', 'للتجهيز · حتى ١٠ ضيوف'),
};

const driverRules = [
  L(
    'Drivers must be 18 or older with a valid driving licence. Passengers must be 6 or older.',
    'يجب أن يكون عمر السائق ١٨ سنة أو أكثر مع رخصة قيادة سارية. عمر الراكب ٦ سنوات أو أكثر.',
  ),
  L(
    'Not suitable during pregnancy or for guests with back or neck problems.',
    'غير مناسب أثناء الحمل أو لمن لديهم مشاكل في الظهر أو الرقبة.',
  ),
];

const eveningInfo = [
  L(
    'The dune drive is bumpy. Not suitable during pregnancy, for children under 3, or for guests with back or neck problems.',
    'القيادة على الكثبان متقلبة. غير مناسبة أثناء الحمل أو للأطفال دون ٣ سنوات أو لمن لديهم مشاكل في الظهر أو الرقبة.',
  ),
  L(
    'Vegetarian and children’s meals are available. Tell us about allergies when you book.',
    'تتوفر وجبات نباتية ووجبات للأطفال. أخبرنا بأي حساسية عند الحجز.',
  ),
];

const quadAddon: SeedAddon = {
  slug: 'quad-30',
  name: L('Quad bike, 30 minutes (per rider, 16+)', 'دراجة رباعية، ٣٠ دقيقة (لكل سائق، ١٦+)'),
  priceMinor: 15000,
  perPax: false,
  maxQty: 6,
};

const photoAddon: SeedAddon = {
  slug: 'photo',
  name: L('Photo set from your guide', 'مجموعة صور من مرشدك'),
  priceMinor: 7500,
  perPax: false,
  maxQty: 1,
};

function desertProduct(o: {
  slug: string;
  citySlug?: string;
  title: T;
  summary: T;
  description: T;
  highlights: T[];
  itinerary: [string, string, string, string][];
  inclusions: T[];
  exclusions?: T[];
  importantInfo?: Localized[];
  faqs?: [string, string, string, string][];
  pickupZones?: Localized[];
  badges?: string[];
  durationMinutes: number;
  imageKey: string;
  featured?: boolean;
  order: number;
  safari: SafariCardInfo;
  variants: SeedVariant[];
  addons?: SeedAddon[];
}): SeedProduct {
  const title = loc(o.title);
  const where =
    o.citySlug === 'abu-dhabi'
      ? ([' in Abu Dhabi', ' في أبوظبي'] as T)
      : o.citySlug === 'sharjah'
        ? ([' from Sharjah', ' من الشارقة'] as T)
        : ([' in Dubai', ' في دبي'] as T);
  return {
    slug: o.slug,
    type: 'safari',
    categorySlug: 'desert-safaris',
    citySlug: o.citySlug ?? 'dubai',
    title,
    summary: loc(o.summary),
    description: loc(o.description),
    highlights: o.highlights.map(loc),
    itinerary: o.itinerary.map(([titleEn, titleAr, bodyEn, bodyAr]) => ({
      title: L(titleEn, titleAr),
      body: L(bodyEn, bodyAr),
    })),
    inclusions: o.inclusions.map(loc),
    exclusions: (
      o.exclusions ?? [['Personal travel insurance and tips.', 'تأمين السفر الشخصي والإكراميات.']]
    ).map(loc),
    whatToBring: bringDesert,
    importantInfo: o.importantInfo ?? eveningInfo,
    safetyStandards: safety,
    meetingPoint: pickupPoint,
    pickupZones: o.pickupZones ?? dubaiZones,
    badges: o.badges ?? ['free_cancellation'],
    durationMinutes: o.durationMinutes,
    languages: ['en', 'ar'],
    confirmationType: 'instant',
    cancellation: freeDay,
    faqs: (o.faqs ?? []).map(([qEn, qAr, aEn, aAr]) => ({ q: L(qEn, qAr), a: L(aEn, aAr) })),
    seoTitle: L(title.en + where[0], title.ar + where[1]),
    seoDescription: loc(o.summary),
    // New products start unrated. Ratings come from real reviews.
    ratingAvg: 0,
    ratingCount: 0,
    featuredGroup: o.featured ? 'desert' : undefined,
    imageKey: o.imageKey,
    safari: o.safari,
    order: o.order,
    variants: o.variants,
    addons: o.addons ?? [],
  };
}

/** One vehicle, buggy, tent or setup sold as a unit. */
function unit(
  slug: string,
  name: T,
  amountMinor: number,
  maxPax: number,
  slots: string[],
  options: { kind?: 'private' | 'vip'; minPax?: number; capacity?: number } = {},
): SeedVariant {
  return vehicleVariant({
    slug,
    en: name[0],
    ar: name[1],
    kind: options.kind ?? 'private',
    amountMinor,
    minPax: options.minPax ?? 1,
    maxPax,
    slots,
    capacity: options.capacity,
  });
}

const privateCar = (amountMinor: number, slots: string[]) =>
  unit(
    'private',
    ['Private 4×4 for your group', 'سيارة دفع رباعي خاصة لمجموعتك'],
    amountMinor,
    6,
    slots,
  );

export const desertProducts: SeedProduct[] = [
  // Evening safaris
  desertProduct({
    slug: 'classic-evening-safari',
    title: ['Classic evening desert safari', 'سفاري الصحراء المسائي الكلاسيكي'],
    summary: [
      'The full evening at an easy price: dune drive, sandboarding, a camel ride, BBQ dinner, and three live shows.',
      'أمسية كاملة بسعر مناسب: قيادة على الكثبان وتزلج على الرمال وركوب الجمل وعشاء شواء وثلاثة عروض حية.',
    ],
    description: [
      'We collect you from your hotel in the afternoon and drive to the red dunes. After a 20 to 25 minute dune drive, you stop for sunset, try sandboarding, and take a short camel ride. The evening ends at our camp with a BBQ buffet, soft drinks, tea and coffee, and three live shows.',
      'نستلمك من فندقك بعد الظهر ونتوجه إلى الكثبان الحمراء. بعد قيادة على الكثبان لمدة ٢٠ إلى ٢٥ دقيقة، نتوقف لمشاهدة الغروب وتجربة التزلج على الرمال وركوب الجمل لفترة قصيرة. تنتهي الأمسية في مخيمنا مع بوفيه شواء ومشروبات غازية وشاي وقهوة وثلاثة عروض حية.',
    ],
    highlights: [
      ['Hotel pickup and drop-off included.', 'التوصيل من الفندق وإليه مشمول.'],
      ['Sunset stop on the high dunes.', 'توقف عند الغروب على الكثبان العالية.'],
      [
        'BBQ buffet with vegetarian dishes, then three live shows.',
        'بوفيه شواء مع أطباق نباتية، ثم ثلاثة عروض حية.',
      ],
    ],
    itinerary: [
      [
        'Pickup',
        'الاستلام',
        'Pickup from 14:30, depending on your area.',
        'الاستلام من الساعة ٢:٣٠ حسب منطقتك.',
      ],
      [
        'Dune drive',
        'القيادة على الكثبان',
        'About 20 to 25 minutes over the red dunes.',
        'نحو ٢٠ إلى ٢٥ دقيقة فوق الكثبان الحمراء.',
      ],
      [
        'Sunset and sandboarding',
        'الغروب والتزلج',
        'Photos, sandboarding, and a short camel ride.',
        'صور وتزلج على الرمال وركوب قصير للجمل.',
      ],
      [
        'Camp evening',
        'أمسية المخيم',
        'BBQ buffet, drinks, and three live shows.',
        'بوفيه شواء ومشروبات وثلاثة عروض حية.',
      ],
      [
        'Drop-off',
        'العودة',
        'Back at your hotel at about 21:30.',
        'العودة إلى فندقك نحو الساعة ٩:٣٠ مساءً.',
      ],
    ],
    inclusions: [
      [
        'Hotel pickup and drop-off in a shared 4×4.',
        'التوصيل من الفندق وإليه في سيارة دفع رباعي مشتركة.',
      ],
      [
        'Dune drive, sandboarding, and a short camel ride.',
        'القيادة على الكثبان والتزلج على الرمال وركوب قصير للجمل.',
      ],
      [
        'BBQ buffet, water, soft drinks, tea, and coffee.',
        'بوفيه شواء وماء ومشروبات غازية وشاي وقهوة.',
      ],
      [
        'Tanoura, belly dance, and fire shows at camp.',
        'عروض التنورة والرقص الشرقي والنار في المخيم.',
      ],
      [
        'Arabic coffee and dates, henna, Arabic costume photos, and shisha.',
        'قهوة عربية وتمر وحناء وصور بالزي العربي وشيشة.',
      ],
    ],
    exclusions: [
      ['Quad bikes, available as an add-on.', 'الدراجات الرباعية، متاحة كإضافة.'],
      ['Personal travel insurance and tips.', 'تأمين السفر الشخصي والإكراميات.'],
    ],
    faqs: [
      [
        'Can we skip the dune drive?',
        'هل يمكننا تخطي القيادة على الكثبان؟',
        'Yes. Tell the driver and you can ride the flat track to camp.',
        'نعم. أخبر السائق ويمكنك سلوك المسار المستوي إلى المخيم.',
      ],
    ],
    durationMinutes: 420,
    imageKey: 'dune-convoy',
    featured: true,
    order: 10,
    safari: {
      section: 'evening',
      label: L('Best value', 'أفضل قيمة'),
      basis: basis.person,
      tags: [tag.pickup, tag.duneDrive, tag.sandboarding, tag.camel, tag.bbq, tag.shows(3)],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared 4×4 seat',
        ar: 'مقعد في سيارة مشتركة',
        adult: 12900,
        child: 9900,
        slots: ['14:30'],
        capacity: 30,
        weekend: true,
      }),
      privateCar(69900, ['14:30']),
    ],
    addons: [quadAddon, photoAddon],
  }),
  desertProduct({
    slug: 'premium-evening-safari',
    title: ['Premium evening desert safari', 'سفاري الصحراء المسائي المميز'],
    summary: [
      'Higher dunes, a longer drive, sofa seating at camp, a live grill, and four shows that end with fireworks.',
      'كثبان أعلى وقيادة أطول وجلسات أرائك في المخيم وشواء مباشر وأربعة عروض تنتهي بالألعاب النارية.',
    ],
    description: [
      'This is the classic evening with more of everything. The dune drive runs for about 30 minutes on higher dunes. At camp you sit on sofas instead of floor cushions, your food comes off a live grill, and the four live shows end with fireworks.',
      'هذه هي الأمسية الكلاسيكية مع المزيد من كل شيء. تستمر القيادة نحو ٣٠ دقيقة على كثبان أعلى. في المخيم تجلس على الأرائك بدلاً من الوسائد الأرضية، ويُقدَّم طعامك من الشواية مباشرة، وتنتهي العروض الأربعة بالألعاب النارية.',
    ],
    highlights: [
      ['About 30 minutes on the high dunes.', 'نحو ٣٠ دقيقة على الكثبان العالية.'],
      ['Sofa seating near the stage.', 'جلسات أرائك قرب المسرح.'],
      ['Live grill and four shows with fireworks.', 'شواء مباشر وأربعة عروض مع ألعاب نارية.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup from 14:30.', 'الاستلام من الساعة ٢:٣٠.'],
      [
        'High dune drive',
        'القيادة على الكثبان العالية',
        'About 30 minutes, then a sunset stop.',
        'نحو ٣٠ دقيقة، ثم توقف عند الغروب.',
      ],
      [
        'Camel and sandboarding',
        'الجمل والتزلج',
        'A longer camel ride and sandboarding.',
        'ركوب أطول للجمل وتزلج على الرمال.',
      ],
      ['Camp', 'المخيم', 'Live grill, drinks, and four shows.', 'شواء مباشر ومشروبات وأربعة عروض.'],
    ],
    inclusions: [
      [
        'Hotel pickup and drop-off in a shared 4×4.',
        'التوصيل من الفندق وإليه في سيارة دفع رباعي مشتركة.',
      ],
      ['Sofa seating and a live grill dinner.', 'جلسات أرائك وعشاء من الشواء المباشر.'],
      ['Unlimited water, soft drinks, tea, and coffee.', 'ماء ومشروبات غازية وشاي وقهوة بلا حدود.'],
      ['Four live shows and fireworks.', 'أربعة عروض حية وألعاب نارية.'],
    ],
    durationMinutes: 420,
    imageKey: 'dune-bashing',
    order: 11,
    safari: {
      section: 'evening',
      label: L('Most popular', 'الأكثر طلباً'),
      basis: basis.person,
      tags: [
        tag.pickup,
        L('30 mins high dunes', '٣٠ دقيقة كثبان عالية'),
        L('Sofa seating', 'جلسات أرائك'),
        L('Live grill', 'شواء مباشر'),
        tag.shows(4),
      ],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared 4×4 seat',
        ar: 'مقعد في سيارة مشتركة',
        adult: 18900,
        child: 14900,
        slots: ['14:30'],
        capacity: 24,
        weekend: true,
      }),
      privateCar(89900, ['14:30']),
    ],
    addons: [quadAddon, photoAddon],
  }),
  desertProduct({
    slug: 'vip-evening-safari',
    title: ['VIP evening desert safari', 'سفاري الصحراء المسائي لكبار الضيوف'],
    summary: [
      'A private lounge area at camp, dinner served at your table, falcon and Arabic dress photos, and six live shows.',
      'ركن خاص في المخيم وعشاء يُقدَّم على طاولتك وصور مع الصقر وبالزي العربي وستة عروض حية.',
    ],
    description: [
      'You get the full evening with fewer people around you. The 4×4 takes a longer route through the dunes. At camp you have your own lounge area, staff serve Arabic dishes and grilled meat at your table, and you can take photos holding a falcon and in traditional dress. Six live shows run through the evening.',
      'تحصل على الأمسية كاملة مع عدد أقل من الناس حولك. تسلك سيارة الدفع الرباعي مساراً أطول عبر الكثبان. في المخيم لديك ركن خاص بك، ويقدّم الفريق الأطباق العربية واللحوم المشوية على طاولتك، ويمكنك التقاط صور مع الصقر وبالزي التقليدي. تستمر ستة عروض حية طوال الأمسية.',
    ],
    highlights: [
      ['Own lounge area away from the main seating.', 'ركن خاص بعيداً عن الجلسات الرئيسية.'],
      ['Dinner served at your table.', 'العشاء يُقدَّم على طاولتك.'],
      ['Falcon photo and Arabic dress photo.', 'صورة مع الصقر وصورة بالزي العربي.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup from 14:00.', 'الاستلام من الساعة ٢:٠٠.'],
      [
        'Extended dune drive',
        'قيادة أطول على الكثبان',
        'A longer route with photo stops.',
        'مسار أطول مع توقفات للصور.',
      ],
      [
        'VIP camp',
        'مخيم كبار الضيوف',
        'Welcome drinks, falcon photos, and dinner served at the table.',
        'مشروبات ترحيبية وصور مع الصقر وعشاء على الطاولة.',
      ],
      ['Shows', 'العروض', 'Six live shows.', 'ستة عروض حية.'],
    ],
    inclusions: [
      ['Hotel pickup and drop-off.', 'التوصيل من الفندق وإليه.'],
      [
        'VIP majlis seating and an à la carte dinner served at your table.',
        'جلسة مجلس لكبار الضيوف وعشاء حسب الطلب يُقدَّم على طاولتك.',
      ],
      [
        'A private photographer for the evening, with the edited photos sent after.',
        'مصور خاص طوال الأمسية، مع إرسال الصور المعدّلة لاحقاً.',
      ],
      [
        'Camel ride, sandboarding, falcon and dress photos.',
        'ركوب الجمل والتزلج وصور مع الصقر وبالزي.',
      ],
      ['Six live shows.', 'ستة عروض حية.'],
    ],
    durationMinutes: 450,
    imageKey: 'desert-dinner',
    order: 12,
    safari: {
      section: 'evening',
      label: L('VIP', 'كبار الضيوف'),
      basis: basis.person,
      tags: [
        tag.pickup,
        L('Private lounge', 'ركن خاص'),
        L('À la carte dinner', 'عشاء حسب الطلب'),
        L('Private photographer', 'مصور خاص'),
        tag.shows(6),
      ],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'VIP seat in a shared 4×4',
        ar: 'مقعد كبار الضيوف في سيارة مشتركة',
        adult: 32900,
        child: 25900,
        slots: ['14:00'],
        capacity: 16,
      }),
      unit('vip', ['Private VIP 4×4', 'سيارة خاصة لكبار الضيوف'], 149900, 6, ['14:00'], {
        kind: 'vip',
      }),
    ],
    addons: [quadAddon],
  }),
  desertProduct({
    slug: 'short-evening-safari',
    title: ['Short evening safari, 4 hours', 'سفاري مسائي قصير، ٤ ساعات'],
    summary: [
      'Dune drive, sunset, sandboarding, and a camel ride in a private 4×4, back in the city by 8 pm. No dinner.',
      'قيادة على الكثبان وغروب وتزلج وركوب الجمل في سيارة خاصة، والعودة إلى المدينة قبل الثامنة مساءً. بدون عشاء.',
    ],
    description: [
      'For guests with dinner plans or a flight to catch. Your private 4×4 picks you up at 15:30, drives the dunes, stops for sunset, sandboarding, and a camel ride, then brings you back. No camp dinner.',
      'لمن لديهم خطط للعشاء أو رحلة طيران. تستلمك سيارتك الخاصة الساعة ٣:٣٠، وتقود على الكثبان، وتتوقف للغروب والتزلج وركوب الجمل، ثم تعيدك. لا يشمل عشاء المخيم.',
    ],
    highlights: [
      ['Private 4×4 for your group.', 'سيارة دفع رباعي خاصة لمجموعتك.'],
      ['Back in the city by about 19:30.', 'العودة إلى المدينة نحو الساعة ٧:٣٠ مساءً.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup at 15:30.', 'الاستلام الساعة ٣:٣٠.'],
      [
        'Dunes and sunset',
        'الكثبان والغروب',
        'Dune drive, sunset, sandboarding, and a camel ride.',
        'قيادة على الكثبان وغروب وتزلج وركوب الجمل.',
      ],
      ['Drop-off', 'العودة', 'Back at about 19:30.', 'العودة نحو الساعة ٧:٣٠ مساءً.'],
    ],
    inclusions: [
      ['Private 4×4 with hotel pickup.', 'سيارة دفع رباعي خاصة مع التوصيل من الفندق.'],
      [
        'Sandboarding, camel ride, water, and soft drinks.',
        'التزلج وركوب الجمل وماء ومشروبات غازية.',
      ],
    ],
    exclusions: [['Dinner and shows.', 'العشاء والعروض.']],
    durationMinutes: 240,
    imageKey: 'dune-bashing',
    order: 13,
    safari: {
      section: 'evening',
      label: L('Back by 8 pm', 'العودة قبل ٨ مساءً'),
      basis: basis.car,
      tags: [
        tag.private4x4,
        tag.duneDrive,
        tag.sandboarding,
        tag.camel,
        L('No dinner', 'بدون عشاء'),
      ],
    },
    variants: [privateCar(64900, ['15:30'])],
  }),
  desertProduct({
    slug: 'abu-dhabi-evening-safari',
    citySlug: 'abu-dhabi',
    title: ['Abu Dhabi evening desert safari', 'سفاري الصحراء المسائي في أبوظبي'],
    summary: [
      'Pickup in Abu Dhabi, a dune drive in the desert outside the city, sunset, and a BBQ dinner with live shows.',
      'الاستلام في أبوظبي وقيادة على الكثبان خارج المدينة وغروب وعشاء شواء مع عروض حية.',
    ],
    description: [
      'Staying in Abu Dhabi? You do not need to travel to Dubai. We pick you up in the city, drive into the dunes, stop for sunset and sandboarding, and finish at a camp with dinner and live shows.',
      'تقيم في أبوظبي؟ لا داعي للسفر إلى دبي. نستلمك في المدينة ونقود إلى الكثبان ونتوقف للغروب والتزلج، ثم ننهي الأمسية في مخيم مع العشاء والعروض الحية.',
    ],
    highlights: [
      ['Pickup from Abu Dhabi hotels.', 'الاستلام من فنادق أبوظبي.'],
      ['Dune drive, sunset, and sandboarding.', 'قيادة على الكثبان وغروب وتزلج.'],
      ['BBQ dinner and live shows.', 'عشاء شواء وعروض حية.'],
    ],
    itinerary: [
      [
        'Pickup',
        'الاستلام',
        'Pickup from 15:00 in Abu Dhabi.',
        'الاستلام من الساعة ٣:٠٠ في أبوظبي.',
      ],
      [
        'Dunes',
        'الكثبان',
        'Dune drive, sunset, and sandboarding.',
        'قيادة على الكثبان وغروب وتزلج.',
      ],
      ['Camp', 'المخيم', 'Camel ride, BBQ dinner, and shows.', 'ركوب الجمل وعشاء شواء وعروض.'],
    ],
    inclusions: [
      ['Pickup and drop-off in Abu Dhabi.', 'التوصيل من وإلى أبوظبي.'],
      ['Dune drive, sandboarding, and camel ride.', 'القيادة على الكثبان والتزلج وركوب الجمل.'],
      ['BBQ dinner, drinks, and live shows.', 'عشاء شواء ومشروبات وعروض حية.'],
    ],
    pickupZones: [L('Hotels and homes in Abu Dhabi city', 'الفنادق والمنازل في مدينة أبوظبي')],
    durationMinutes: 420,
    imageKey: 'dune-convoy',
    order: 14,
    safari: {
      section: 'evening',
      label: L('From Abu Dhabi', 'من أبوظبي'),
      basis: basis.person,
      tags: [tag.pickup, tag.duneDrive, tag.sandboarding, tag.bbq, tag.shows(3)],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared 4×4 seat',
        ar: 'مقعد في سيارة مشتركة',
        adult: 15900,
        child: 11900,
        slots: ['15:00'],
        capacity: 24,
      }),
      privateCar(89900, ['15:00']),
    ],
    addons: [quadAddon],
  }),

  // Morning and sunrise
  desertProduct({
    slug: 'private-morning-safari',
    title: ['Private morning desert safari', 'سفاري الصحراء الصباحي الخاص'],
    summary: [
      'A private 4×4 for your group in the cool morning: dune drive, sandboarding, camel ride, Arabic coffee and dates.',
      'سيارة خاصة لمجموعتك في الصباح البارد: قيادة على الكثبان وتزلج وركوب الجمل وقهوة عربية وتمر.',
    ],
    description: [
      'Mornings are cooler and quieter in the dunes. Your driver collects you at 08:00, drives the dunes, and stops for sandboarding, a camel ride, and Arabic coffee with dates. You are back by about noon.',
      'الصباح أبرد وأهدأ في الكثبان. يستلمك سائقك الساعة ٨:٠٠، ويقود على الكثبان، ويتوقف للتزلج وركوب الجمل والقهوة العربية مع التمر. تعود نحو الظهر.',
    ],
    highlights: [
      ['Only your group in the car.', 'مجموعتك فقط في السيارة.'],
      ['Cooler temperatures and softer light for photos.', 'حرارة أبرد وضوء ألطف للصور.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup at 08:00.', 'الاستلام الساعة ٨:٠٠.'],
      [
        'Dunes',
        'الكثبان',
        'Dune drive, sandboarding, and a camel ride.',
        'قيادة على الكثبان وتزلج وركوب الجمل.',
      ],
      [
        'Coffee stop',
        'استراحة القهوة',
        'Arabic coffee and dates in the shade.',
        'قهوة عربية وتمر في الظل.',
      ],
      ['Drop-off', 'العودة', 'Back at about 12:00.', 'العودة نحو الساعة ١٢:٠٠.'],
    ],
    inclusions: [
      ['Private 4×4 with hotel pickup.', 'سيارة دفع رباعي خاصة مع التوصيل من الفندق.'],
      [
        'Sandboarding, camel ride, coffee, dates, and water.',
        'التزلج وركوب الجمل والقهوة والتمر والماء.',
      ],
    ],
    durationMinutes: 240,
    imageKey: 'dune-convoy',
    order: 20,
    safari: {
      section: 'morning',
      label: L('Private', 'خاص'),
      basis: basis.car,
      tags: [
        tag.private4x4,
        tag.duneDrive,
        tag.sandboarding,
        tag.camel,
        L('Coffee and dates', 'قهوة وتمر'),
      ],
    },
    variants: [privateCar(54900, ['08:00'])],
    addons: [quadAddon],
  }),
  desertProduct({
    slug: 'sunrise-desert-safari',
    title: ['Sunrise desert safari', 'سفاري الشروق في الصحراء'],
    summary: [
      'Leave before dawn and watch the sun come up over the dunes, then a slow drive and a light breakfast.',
      'انطلق قبل الفجر وشاهد الشمس تشرق فوق الكثبان، ثم قيادة هادئة وفطور خفيف.',
    ],
    description: [
      'Your private 4×4 collects you at 05:00 so you reach the dunes before sunrise. After the sun is up, there is time for photos, a gentle dune drive, and a light breakfast before the heat arrives.',
      'تستلمك سيارتك الخاصة الساعة ٥:٠٠ لتصل إلى الكثبان قبل الشروق. بعد طلوع الشمس هناك وقت للصور وقيادة هادئة على الكثبان وفطور خفيف قبل أن تشتد الحرارة.',
    ],
    highlights: [
      ['Sunrise from the top of a dune.', 'الشروق من أعلى الكثيب.'],
      ['Empty dunes and soft light for photos.', 'كثبان خالية وضوء ناعم للصور.'],
    ],
    itinerary: [
      [
        'Pickup',
        'الاستلام',
        'Pickup at 05:00, timed to the sunrise.',
        'الاستلام الساعة ٥:٠٠، حسب موعد الشروق.',
      ],
      ['Sunrise', 'الشروق', 'Watch from a high dune.', 'المشاهدة من كثيب عالٍ.'],
      [
        'Drive and breakfast',
        'القيادة والفطور',
        'Gentle dune drive and breakfast.',
        'قيادة هادئة وفطور.',
      ],
    ],
    inclusions: [
      ['Private 4×4 with hotel pickup.', 'سيارة دفع رباعي خاصة مع التوصيل من الفندق.'],
      ['Light breakfast, coffee, and water.', 'فطور خفيف وقهوة وماء.'],
    ],
    durationMinutes: 270,
    imageKey: 'sunrise-dunes',
    order: 21,
    safari: {
      section: 'morning',
      label: L('Early start', 'انطلاق مبكر'),
      basis: basis.car,
      tags: [
        L('Sunrise', 'الشروق'),
        tag.private4x4,
        tag.breakfast,
        L('Photo stops', 'توقفات للصور'),
      ],
    },
    variants: [privateCar(59900, ['05:00'])],
  }),

  // Dune buggies
  desertProduct({
    slug: 'buggy-1000cc-two-seat',
    title: ['1000cc dune buggy, private tour', 'باغي ١٠٠٠ سي سي، جولة خاصة'],
    summary: [
      'Drive your own two-seat 1000cc buggy behind a guide on a private tour, with private hotel pickup.',
      'قُد باغي بمقعدين بمحرك ١٠٠٠ سي سي خلف المرشد في جولة خاصة، مع توصيل خاص من الفندق.',
    ],
    description: [
      'A good first buggy. The two-seat 1000cc buggy is powerful enough for the dunes and easy to control. Your guide rides ahead and sets the pace for your group. Choose 60 or 120 minutes of driving.',
      'باغي مثالي للمرة الأولى. باغي المقعدين بمحرك ١٠٠٠ سي سي قوي بما يكفي للكثبان وسهل التحكم. يتقدم مرشدك ويحدد السرعة لمجموعتك. اختر ٦٠ أو ١٢٠ دقيقة من القيادة.',
    ],
    highlights: [
      ['You drive, with a guide leading.', 'أنت تقود، والمرشد يتقدم.'],
      ['Private tour, no other guests in your group.', 'جولة خاصة، دون ضيوف آخرين في مجموعتك.'],
      ['Helmet, goggles, and face cover provided.', 'نوفر الخوذة والنظارات وغطاء الوجه.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Private pickup from your hotel.', 'استلام خاص من فندقك.'],
      [
        'Briefing',
        'الإحاطة',
        'Controls, hand signals, and a short practice.',
        'أدوات التحكم وإشارات اليد وتجربة قصيرة.',
      ],
      ['Drive', 'القيادة', '60 or 120 minutes behind your guide.', '٦٠ أو ١٢٠ دقيقة خلف مرشدك.'],
      ['Return', 'العودة', 'Drinks, then back to your hotel.', 'مشروبات ثم العودة إلى فندقك.'],
    ],
    inclusions: [
      ['Two-seat 1000cc buggy and fuel.', 'باغي بمقعدين ١٠٠٠ سي سي والوقود.'],
      ['Private hotel pickup and drop-off.', 'توصيل خاص من الفندق وإليه.'],
      ['Guide, helmet, goggles, and water.', 'المرشد والخوذة والنظارات والماء.'],
    ],
    importantInfo: driverRules,
    durationMinutes: 240,
    imageKey: 'dune-buggy',
    featured: true,
    order: 30,
    safari: {
      section: 'buggy',
      label: L('Best value', 'أفضل قيمة'),
      basis: basis.buggy2,
      tags: [L('1000cc', '١٠٠٠ سي سي'), tag.min60, tag.privateTour, tag.privatePickup, tag.helmet],
    },
    variants: [
      unit('60', ['60 minutes driving', '٦٠ دقيقة قيادة'], 89900, 2, ['08:00', '15:00'], {
        capacity: 6,
      }),
      unit('120', ['120 minutes driving', '١٢٠ دقيقة قيادة'], 149900, 2, ['08:00', '15:00'], {
        capacity: 6,
      }),
    ],
    addons: [photoAddon],
  }),
  desertProduct({
    slug: 'buggy-1000cc-turbo',
    title: ['1000cc turbo sport buggy, private tour', 'باغي رياضي تيربو ١٠٠٠ سي سي، جولة خاصة'],
    summary: [
      'A turbocharged sport buggy with long-travel suspension for bigger dunes, on a private guided tour.',
      'باغي رياضي بشاحن توربيني ونظام تعليق طويل للكثبان الأكبر، في جولة خاصة مع مرشد.',
    ],
    description: [
      'The turbo model has more power and a softer ride over large dunes. It suits drivers who have tried a buggy before. Your guide picks a longer route with bigger climbs.',
      'يتمتع طراز التيربو بقوة أكبر وقيادة أنعم فوق الكثبان الكبيرة. يناسب من جرّب قيادة الباغي من قبل. يختار مرشدك مساراً أطول بصعودات أكبر.',
    ],
    highlights: [
      ['Turbo engine and long-travel suspension.', 'محرك تيربو ونظام تعليق طويل.'],
      ['Longer route on bigger dunes.', 'مسار أطول على كثبان أكبر.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Private pickup from your hotel.', 'استلام خاص من فندقك.'],
      ['Briefing', 'الإحاطة', 'Controls and hand signals.', 'أدوات التحكم وإشارات اليد.'],
      ['Drive', 'القيادة', '60 or 120 minutes behind your guide.', '٦٠ أو ١٢٠ دقيقة خلف مرشدك.'],
    ],
    inclusions: [
      ['Two-seat 1000cc turbo buggy and fuel.', 'باغي تيربو بمقعدين ١٠٠٠ سي سي والوقود.'],
      ['Private hotel pickup and drop-off.', 'توصيل خاص من الفندق وإليه.'],
      ['Guide, helmet, goggles, and water.', 'المرشد والخوذة والنظارات والماء.'],
    ],
    importantInfo: driverRules,
    durationMinutes: 240,
    imageKey: 'dune-buggy',
    order: 31,
    safari: {
      section: 'buggy',
      label: L('Premium ride', 'تجربة مميزة'),
      basis: basis.buggy2,
      tags: [L('1000cc turbo', 'تيربو ١٠٠٠ سي سي'), tag.min60, tag.privateTour, tag.privatePickup],
    },
    variants: [
      unit('60', ['60 minutes driving', '٦٠ دقيقة قيادة'], 119900, 2, ['08:00', '15:00'], {
        capacity: 4,
      }),
      unit('120', ['120 minutes driving', '١٢٠ دقيقة قيادة'], 189900, 2, ['08:00', '15:00'], {
        capacity: 4,
      }),
    ],
    addons: [photoAddon],
  }),
  desertProduct({
    slug: 'buggy-3000cc-v6',
    title: ['3000cc V6 dune buggy, private tour', 'باغي ٣٠٠٠ سي سي V6، جولة خاصة'],
    summary: [
      'Our most powerful buggy: a 3000cc V6 for experienced drivers, on a private tour with hotel pickup.',
      'أقوى باغي لدينا: محرك V6 بسعة ٣٠٠٠ سي سي للسائقين ذوي الخبرة، في جولة خاصة مع التوصيل من الفندق.',
    ],
    description: [
      'The V6 buggy has a lot of power, so it is for confident drivers. Your guide checks your driving on a short practice loop first, then leads you into the open dunes.',
      'باغي V6 قوي جداً، لذلك هو للسائقين الواثقين. يتحقق مرشدك من قيادتك على حلقة تدريب قصيرة أولاً، ثم يقودك إلى الكثبان المفتوحة.',
    ],
    highlights: [
      ['3000cc V6 engine.', 'محرك V6 بسعة ٣٠٠٠ سي سي.'],
      ['Practice loop before the open dunes.', 'حلقة تدريب قبل الكثبان المفتوحة.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Private pickup from your hotel.', 'استلام خاص من فندقك.'],
      [
        'Practice loop',
        'حلقة التدريب',
        'Short loop with your guide watching.',
        'حلقة قصيرة تحت مراقبة مرشدك.',
      ],
      [
        'Open dunes',
        'الكثبان المفتوحة',
        'About 60 minutes of driving.',
        'نحو ٦٠ دقيقة من القيادة.',
      ],
    ],
    inclusions: [
      ['Two-seat 3000cc V6 buggy and fuel.', 'باغي V6 بمقعدين ٣٠٠٠ سي سي والوقود.'],
      ['Private hotel pickup and drop-off.', 'توصيل خاص من الفندق وإليه.'],
      ['Guide, helmet, goggles, and water.', 'المرشد والخوذة والنظارات والماء.'],
    ],
    importantInfo: driverRules,
    durationMinutes: 240,
    imageKey: 'dune-buggy',
    order: 32,
    safari: {
      section: 'buggy',
      label: L('Most powerful', 'الأقوى'),
      basis: basis.buggy2,
      tags: [L('3000cc V6', '٣٠٠٠ سي سي V6'), tag.min60, tag.privateTour, tag.privatePickup],
    },
    variants: [
      unit('60', ['60 minutes driving', '٦٠ دقيقة قيادة'], 145000, 2, ['08:00', '15:00'], {
        capacity: 3,
      }),
    ],
    addons: [photoAddon],
  }),
  desertProduct({
    slug: 'buggy-family-four-seat',
    title: ['Four-seat family dune buggy', 'باغي عائلي بأربعة مقاعد'],
    summary: [
      'One parent drives, up to three more ride along. A four-seat 1000cc buggy on a private guided tour.',
      'يقود أحد الوالدين ويركب حتى ثلاثة آخرين. باغي بأربعة مقاعد ١٠٠٠ سي سي في جولة خاصة مع مرشد.',
    ],
    description: [
      'The family buggy keeps everyone together. An adult drives, and children aged 6 and over ride in the back with seat belts. The guide keeps a gentler pace on smaller dunes.',
      'الباغي العائلي يبقي الجميع معاً. يقود شخص بالغ، ويركب الأطفال من عمر ٦ سنوات فأكثر في الخلف مع أحزمة الأمان. يحافظ المرشد على سرعة أهدأ على كثبان أصغر.',
    ],
    highlights: [
      ['Four seats, one buggy.', 'أربعة مقاعد في باغي واحد.'],
      ['Gentler route for families.', 'مسار أهدأ للعائلات.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Private pickup from your hotel.', 'استلام خاص من فندقك.'],
      [
        'Briefing',
        'الإحاطة',
        'Seat belts, helmets, and controls.',
        'الأحزمة والخوذ وأدوات التحكم.',
      ],
      ['Drive', 'القيادة', 'About 60 minutes behind your guide.', 'نحو ٦٠ دقيقة خلف مرشدك.'],
    ],
    inclusions: [
      ['Four-seat 1000cc buggy and fuel.', 'باغي بأربعة مقاعد ١٠٠٠ سي سي والوقود.'],
      ['Private hotel pickup and drop-off.', 'توصيل خاص من الفندق وإليه.'],
      ['Guide, helmets, goggles, and water.', 'المرشد والخوذ والنظارات والماء.'],
    ],
    importantInfo: driverRules,
    durationMinutes: 240,
    imageKey: 'dune-buggy',
    order: 33,
    safari: {
      section: 'buggy',
      label: L('Family', 'للعائلات'),
      basis: basis.buggy4,
      tags: [
        L('1000cc four-seat', '١٠٠٠ سي سي بأربعة مقاعد'),
        tag.min60,
        tag.privateTour,
        tag.privatePickup,
      ],
    },
    variants: [
      unit('60', ['60 minutes driving', '٦٠ دقيقة قيادة'], 149900, 4, ['08:00', '15:00'], {
        capacity: 3,
      }),
    ],
  }),
  desertProduct({
    slug: 'buggy-evening-safari-combo',
    title: ['Dune buggy and evening safari', 'باغي الكثبان مع السفاري المسائي'],
    summary: [
      'Drive a 1000cc buggy for an hour in the afternoon, then stay for sunset, BBQ dinner, and live shows at camp.',
      'قُد باغي ١٠٠٠ سي سي لمدة ساعة بعد الظهر، ثم ابقَ للغروب وعشاء الشواء والعروض الحية في المخيم.',
    ],
    description: [
      'The afternoon starts with 60 minutes in a two-seat 1000cc buggy behind your guide. After the drive you move to our camp for sunset, a camel ride, a BBQ dinner, and live shows before the drive home.',
      'تبدأ فترة ما بعد الظهر بـ٦٠ دقيقة في باغي بمقعدين ١٠٠٠ سي سي خلف مرشدك. بعد القيادة تنتقل إلى مخيمنا للغروب وركوب الجمل وعشاء الشواء والعروض الحية قبل العودة.',
    ],
    highlights: [
      ['60 minutes of buggy driving.', '٦٠ دقيقة من قيادة الباغي.'],
      ['Camp dinner and live shows included.', 'عشاء المخيم والعروض الحية مشمولة.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Private pickup at 14:00.', 'استلام خاص الساعة ٢:٠٠.'],
      ['Buggy drive', 'قيادة الباغي', '60 minutes behind your guide.', '٦٠ دقيقة خلف مرشدك.'],
      [
        'Camp evening',
        'أمسية المخيم',
        'Sunset, camel ride, dinner, and shows.',
        'الغروب وركوب الجمل والعشاء والعروض.',
      ],
    ],
    inclusions: [
      [
        'Two-seat 1000cc buggy, fuel, and safety gear.',
        'باغي بمقعدين ١٠٠٠ سي سي والوقود ومعدات السلامة.',
      ],
      ['Private hotel pickup and drop-off.', 'توصيل خاص من الفندق وإليه.'],
      [
        'Camel ride, BBQ dinner, drinks, and live shows.',
        'ركوب الجمل وعشاء الشواء والمشروبات والعروض الحية.',
      ],
    ],
    importantInfo: driverRules,
    durationMinutes: 450,
    imageKey: 'campfire',
    order: 34,
    safari: {
      section: 'buggy',
      label: L('Dinner included', 'يشمل العشاء'),
      basis: basis.buggy2,
      tags: [L('1000cc', '١٠٠٠ سي سي'), tag.min60, tag.bbq, tag.shows(3), tag.privatePickup],
    },
    variants: [
      unit(
        'combo',
        ['Buggy for 2 with camp dinner', 'باغي لشخصين مع عشاء المخيم'],
        169900,
        2,
        ['14:00'],
        { capacity: 6 },
      ),
    ],
  }),
  desertProduct({
    slug: 'buggy-private-dinner-for-two',
    title: ['Couples buggy and private dinner', 'باغي للأزواج مع عشاء خاص'],
    summary: [
      'A buggy drive for two at sunset, then dinner at a private table set up in the dunes, just for you.',
      'قيادة باغي لشخصين عند الغروب، ثم عشاء على طاولة خاصة في الكثبان، لكما فقط.',
    ],
    description: [
      'Drive a two-seat buggy into the dunes as the sun goes down. Your guide brings you to a table lit with lanterns, set away from any camp. A host serves a four-course dinner, then your private car takes you home.',
      'قُد باغي بمقعدين إلى الكثبان مع غروب الشمس. يأخذكما المرشد إلى طاولة مضاءة بالفوانيس بعيداً عن أي مخيم. يقدّم المضيف عشاءً من أربعة أطباق، ثم تعيدكما سيارتكما الخاصة.',
    ],
    highlights: [
      ['Private table away from other guests.', 'طاولة خاصة بعيداً عن الضيوف الآخرين.'],
      ['Four-course dinner served by a host.', 'عشاء من أربعة أطباق يقدّمه مضيف.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Private pickup at 15:00.', 'استلام خاص الساعة ٣:٠٠.'],
      ['Sunset drive', 'قيادة الغروب', '60 minutes in your buggy.', '٦٠ دقيقة في الباغي.'],
      [
        'Private dinner',
        'عشاء خاص',
        'Lantern-lit table and four courses.',
        'طاولة بالفوانيس وأربعة أطباق.',
      ],
    ],
    inclusions: [
      ['Two-seat buggy, fuel, and safety gear.', 'باغي بمقعدين والوقود ومعدات السلامة.'],
      ['Private table setup and four-course dinner.', 'تجهيز طاولة خاصة وعشاء من أربعة أطباق.'],
      ['Private car to and from your hotel.', 'سيارة خاصة من فندقك وإليه.'],
    ],
    importantInfo: driverRules,
    durationMinutes: 330,
    imageKey: 'lantern-camp',
    order: 35,
    safari: {
      section: 'buggy',
      label: L('Couples', 'للأزواج'),
      basis: basis.couple,
      tags: [
        L('1000cc', '١٠٠٠ سي سي'),
        tag.min60,
        L('Private dinner', 'عشاء خاص'),
        tag.privatePickup,
      ],
    },
    variants: [
      unit('couple', ['Buggy and dinner for 2', 'باغي وعشاء لشخصين'], 399000, 2, ['15:00'], {
        kind: 'vip',
        minPax: 2,
        capacity: 2,
      }),
    ],
    addons: [
      {
        slug: 'cake',
        name: L('Celebration cake', 'كيك احتفال'),
        priceMinor: 15000,
        perPax: false,
        maxQty: 1,
      },
    ],
  }),

  // Quad bikes
  desertProduct({
    slug: 'quad-bike-session',
    title: ['Guided quad bike ride', 'جولة دراجة رباعية مع مرشد'],
    summary: [
      'Ride your own quad bike behind a guide for 30, 60, or 120 minutes, with shared transfer from Dubai.',
      'قُد دراجتك الرباعية خلف المرشد لمدة ٣٠ أو ٦٠ أو ١٢٠ دقيقة، مع نقل مشترك من دبي.',
    ],
    description: [
      'Each rider gets their own automatic quad bike. After a briefing and a practice lap, your guide leads the group through the dunes. Longer rides go further into the open desert.',
      'يحصل كل سائق على دراجة رباعية أوتوماتيكية خاصة به. بعد الإحاطة ولفة تدريبية، يقود المرشد المجموعة عبر الكثبان. الجولات الأطول تصل أبعد في الصحراء المفتوحة.',
    ],
    highlights: [
      ['Automatic quads, easy for first-timers.', 'دراجات أوتوماتيكية سهلة للمبتدئين.'],
      ['Practice lap before you head out.', 'لفة تدريبية قبل الانطلاق.'],
    ],
    itinerary: [
      ['Transfer', 'النقل', 'Shared pickup from Dubai.', 'استلام مشترك من دبي.'],
      [
        'Briefing',
        'الإحاطة',
        'Helmet, goggles, and a practice lap.',
        'الخوذة والنظارات ولفة تدريبية.',
      ],
      [
        'Ride',
        'الجولة',
        '30, 60, or 120 minutes with your guide.',
        '٣٠ أو ٦٠ أو ١٢٠ دقيقة مع مرشدك.',
      ],
    ],
    inclusions: [
      ['Quad bike, fuel, helmet, and goggles.', 'الدراجة الرباعية والوقود والخوذة والنظارات.'],
      ['Guide and water.', 'المرشد والماء.'],
      ['Shared transfer from Dubai.', 'نقل مشترك من دبي.'],
    ],
    importantInfo: [
      L('Riders must be 16 or older.', 'يجب أن يكون عمر السائق ١٦ سنة أو أكثر.'),
      L(
        'Not suitable during pregnancy or for guests with back or neck problems.',
        'غير مناسب أثناء الحمل أو لمن لديهم مشاكل في الظهر أو الرقبة.',
      ),
    ],
    durationMinutes: 180,
    imageKey: 'quad-bike',
    order: 40,
    safari: {
      section: 'quad',
      label: L('30 to 120 mins', '٣٠ إلى ١٢٠ دقيقة'),
      basis: basis.rider,
      tags: [
        L('Automatic quad', 'دراجة أوتوماتيكية'),
        L('Guided', 'مع مرشد'),
        tag.helmet,
        tag.pickup,
      ],
    },
    variants: [30, 60, 120].map((minutes) =>
      sharedVariant({
        slug: `${minutes}`,
        en: `${minutes} minutes`,
        ar: `${minutes} دقيقة`,
        adult: { 30: 14900, 60: 24900, 120: 44900 }[minutes]!,
        child: 0,
        slots: ['09:00', '15:30'],
        allowChild: false,
        allowInfant: false,
        capacity: 10,
      }),
    ),
  }),
  desertProduct({
    slug: 'morning-quad-adventure',
    title: ['Morning quad bike and dune adventure', 'مغامرة صباحية بالدراجة الرباعية والكثبان'],
    summary: [
      'A 30-minute quad ride, a dune drive in a 4×4, sandboarding, and a camel ride, all before lunch.',
      'جولة دراجة رباعية لمدة ٣٠ دقيقة وقيادة على الكثبان في سيارة دفع رباعي وتزلج وركوب الجمل، كلها قبل الغداء.',
    ],
    description: [
      'A busy morning in the dunes. You ride a quad bike for 30 minutes, then join the 4×4 for a dune drive, sandboarding, and a short camel ride. Back in Dubai by early afternoon.',
      'صباح مليء بالنشاط في الكثبان. تقود دراجة رباعية لمدة ٣٠ دقيقة، ثم تنضم إلى سيارة الدفع الرباعي لقيادة على الكثبان وتزلج وركوب قصير للجمل. العودة إلى دبي في بداية فترة ما بعد الظهر.',
    ],
    highlights: [
      [
        'Quad bike and dune drive in one trip.',
        'الدراجة الرباعية والقيادة على الكثبان في رحلة واحدة.',
      ],
      ['Cooler morning hours.', 'ساعات الصباح الأبرد.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup at 08:00.', 'الاستلام الساعة ٨:٠٠.'],
      ['Quad ride', 'جولة الدراجة', '30 minutes with a guide.', '٣٠ دقيقة مع مرشد.'],
      [
        'Dunes',
        'الكثبان',
        'Dune drive, sandboarding, and a camel ride.',
        'قيادة على الكثبان وتزلج وركوب الجمل.',
      ],
    ],
    inclusions: [
      ['Hotel pickup in a shared 4×4.', 'التوصيل من الفندق في سيارة مشتركة.'],
      [
        '30-minute quad ride with safety gear.',
        'جولة دراجة رباعية لمدة ٣٠ دقيقة مع معدات السلامة.',
      ],
      ['Sandboarding, camel ride, and water.', 'التزلج وركوب الجمل والماء.'],
    ],
    importantInfo: [
      L('Quad riders must be 16 or older.', 'يجب أن يكون عمر سائق الدراجة ١٦ سنة أو أكثر.'),
    ],
    durationMinutes: 300,
    imageKey: 'quad-bike',
    order: 41,
    safari: {
      section: 'quad',
      label: L('Morning combo', 'باقة صباحية'),
      basis: basis.personOnly,
      tags: [
        L('30 mins quad', '٣٠ دقيقة دراجة'),
        tag.duneDrive,
        tag.sandboarding,
        tag.camel,
        tag.pickup,
      ],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Quad rider with shared 4×4',
        ar: 'سائق دراجة مع سيارة مشتركة',
        adult: 27900,
        child: 0,
        slots: ['08:00'],
        allowChild: false,
        allowInfant: false,
        capacity: 12,
      }),
    ],
  }),

  // Overnight
  desertProduct({
    slug: 'overnight-desert-camp',
    title: ['Overnight desert camp', 'مبيت في مخيم الصحراء'],
    summary: [
      'The full evening safari, then a night in a camp tent under the stars, with breakfast in the morning.',
      'السفاري المسائي كاملاً، ثم ليلة في خيمة المخيم تحت النجوم، مع فطور في الصباح.',
    ],
    description: [
      'After the dune drive, sunset, dinner, and shows, the day visitors leave and the camp goes quiet. You sleep in a tent with mattresses, pillows, and blankets. In the morning there is breakfast before the drive back.',
      'بعد القيادة على الكثبان والغروب والعشاء والعروض، يغادر زوار اليوم ويهدأ المخيم. تنام في خيمة مع مراتب ووسائد وبطانيات. في الصباح يُقدَّم الفطور قبل العودة.',
    ],
    highlights: [
      ['Quiet night after the day visitors leave.', 'ليلة هادئة بعد مغادرة زوار اليوم.'],
      ['Stargazing away from city lights.', 'مراقبة النجوم بعيداً عن أضواء المدينة.'],
      ['Breakfast before you leave.', 'فطور قبل المغادرة.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup from 15:00.', 'الاستلام من الساعة ٣:٠٠.'],
      [
        'Evening safari',
        'السفاري المسائي',
        'Dune drive, sunset, camel ride, and sandboarding.',
        'قيادة على الكثبان وغروب وركوب الجمل وتزلج.',
      ],
      [
        'Dinner and night',
        'العشاء والمبيت',
        'BBQ dinner, shows, then a night in your tent.',
        'عشاء شواء وعروض ثم ليلة في خيمتك.',
      ],
      [
        'Morning',
        'الصباح',
        'Breakfast and drop-off by about 09:30.',
        'الفطور والعودة نحو الساعة ٩:٣٠.',
      ],
    ],
    inclusions: [
      ['Hotel pickup and drop-off.', 'التوصيل من الفندق وإليه.'],
      ['Evening safari, BBQ dinner, and shows.', 'السفاري المسائي وعشاء الشواء والعروض.'],
      ['Tent with bedding, and breakfast.', 'خيمة مع فراش، وفطور.'],
      [
        'Telescope stargazing with a guide, campfire stories, and the desert sunrise.',
        'مراقبة النجوم بالتلسكوب مع مرشد، وحكايات حول النار، وشروق الصحراء.',
      ],
    ],
    importantInfo: [
      L('Shared toilets and showers at camp.', 'دورات مياه ودشات مشتركة في المخيم.'),
      L(
        'Nights in winter can be cold. Bring a warm layer.',
        'قد تكون الليالي باردة في الشتاء. أحضر طبقة دافئة.',
      ),
    ],
    durationMinutes: 1080,
    imageKey: 'desert-camp',
    order: 50,
    safari: {
      section: 'overnight',
      label: L('Sleep in the dunes', 'نوم في الكثبان'),
      basis: basis.person,
      tags: [
        L('Evening safari', 'سفاري مسائي'),
        tag.bbq,
        L('Camp tent', 'خيمة المخيم'),
        tag.breakfast,
        tag.pickup,
      ],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared camp, shared 4×4',
        ar: 'مخيم مشترك وسيارة مشتركة',
        adult: 39900,
        child: 29900,
        slots: ['15:00'],
        capacity: 20,
      }),
      privateCar(159900, ['15:00']),
    ],
  }),
  desertProduct({
    slug: 'deluxe-overnight-tent',
    title: ['Deluxe tent overnight', 'مبيت في خيمة فاخرة'],
    summary: [
      'A private tent with a real bed and its own bathroom, dinner at camp, and breakfast, with a private 4×4.',
      'خيمة خاصة بسرير حقيقي وحمام خاص، وعشاء في المخيم، وفطور، مع سيارة دفع رباعي خاصة.',
    ],
    description: [
      'For a night in the desert without giving up comfort. Your tent has a proper bed, lights, a fan or heater depending on the season, and an attached bathroom. A private 4×4 brings you in for sunset and takes you back after breakfast.',
      'لليلة في الصحراء دون التخلي عن الراحة. خيمتك فيها سرير حقيقي وإضاءة ومروحة أو مدفأة حسب الموسم وحمام ملحق. تأخذك سيارة خاصة لمشاهدة الغروب وتعيدك بعد الفطور.',
    ],
    highlights: [
      ['Bed and attached bathroom.', 'سرير وحمام ملحق.'],
      ['Private 4×4 both ways.', 'سيارة خاصة ذهاباً وإياباً.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Private pickup at 15:00.', 'استلام خاص الساعة ٣:٠٠.'],
      [
        'Dunes and sunset',
        'الكثبان والغروب',
        'Dune drive and sunset stop.',
        'قيادة على الكثبان وتوقف للغروب.',
      ],
      [
        'Evening',
        'الأمسية',
        'Dinner, shows, and the night in your tent.',
        'العشاء والعروض والمبيت في خيمتك.',
      ],
      ['Morning', 'الصباح', 'Breakfast and private drop-off.', 'الفطور والعودة الخاصة.'],
    ],
    inclusions: [
      ['Private tent with bed and bathroom.', 'خيمة خاصة بسرير وحمام.'],
      ['Dinner, shows, and breakfast.', 'العشاء والعروض والفطور.'],
      ['Private 4×4 with hotel pickup.', 'سيارة خاصة مع التوصيل من الفندق.'],
    ],
    durationMinutes: 1080,
    imageKey: 'lantern-camp',
    order: 51,
    safari: {
      section: 'overnight',
      label: L('Private tent', 'خيمة خاصة'),
      basis: basis.tent,
      tags: [L('Bed and bathroom', 'سرير وحمام'), tag.bbq, tag.breakfast, tag.private4x4],
    },
    variants: [
      unit('tent', ['Deluxe tent', 'خيمة فاخرة'], 169000, 3, ['15:00'], {
        kind: 'vip',
        capacity: 4,
      }),
    ],
  }),

  // Private and VIP
  desertProduct({
    slug: 'private-desert-setup',
    title: ['Private desert setup for your group', 'تجهيز صحراوي خاص لمجموعتك'],
    summary: [
      'Your own camp in the dunes for up to 10 guests: seating, bonfire, live grill, a host, and private transport.',
      'مخيمك الخاص في الكثبان لحتى ١٠ ضيوف: جلسات ونار مخيم وشواء مباشر ومضيف ونقل خاص.',
    ],
    description: [
      'Good for birthdays, proposals, and family gatherings. We set up a seating area with rugs, cushions, and lanterns around a bonfire. A host and a chef look after your group only, and private 4×4s bring everyone in and out.',
      'مناسب لأعياد الميلاد وطلبات الزواج والتجمعات العائلية. نجهّز جلسة بالسجاد والوسائد والفوانيس حول نار المخيم. يعتني مضيف وطاهٍ بمجموعتك فقط، وتنقل سيارات خاصة الجميع ذهاباً وإياباً.',
    ],
    highlights: [
      ['Only your group at the setup.', 'مجموعتك فقط في المكان.'],
      ['Bonfire and live grill.', 'نار مخيم وشواء مباشر.'],
      ['Host and chef for the evening.', 'مضيف وطاهٍ طوال الأمسية.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Private 4×4 pickup at 15:30.', 'استلام بسيارات خاصة الساعة ٣:٣٠.'],
      ['Dunes', 'الكثبان', 'Short dune drive and sunset.', 'قيادة قصيرة على الكثبان والغروب.'],
      ['Your camp', 'مخيمك', 'Bonfire, live grill, and music.', 'نار مخيم وشواء مباشر وموسيقى.'],
    ],
    inclusions: [
      ['Private setup with seating, rugs, and lanterns.', 'تجهيز خاص بالجلسات والسجاد والفوانيس.'],
      ['Host, chef, live grill dinner, and drinks.', 'مضيف وطاهٍ وعشاء شواء مباشر ومشروبات.'],
      ['Private 4×4 transport for the group.', 'نقل بسيارات خاصة للمجموعة.'],
    ],
    durationMinutes: 360,
    imageKey: 'campfire',
    order: 60,
    safari: {
      section: 'private',
      label: L('Your own camp', 'مخيمك الخاص'),
      basis: basis.setup,
      tags: [
        L('Private camp', 'مخيم خاص'),
        L('Bonfire', 'نار مخيم'),
        L('Live grill', 'شواء مباشر'),
        L('Private host', 'مضيف خاص'),
        tag.privatePickup,
      ],
    },
    variants: [
      unit('setup', ['Private setup', 'تجهيز خاص'], 289900, 10, ['15:30'], {
        kind: 'vip',
        minPax: 2,
        capacity: 2,
      }),
    ],
    addons: [
      {
        slug: 'cake',
        name: L('Celebration cake', 'كيك احتفال'),
        priceMinor: 15000,
        perPax: false,
        maxQty: 1,
      },
    ],
  }),
  desertProduct({
    slug: 'heritage-desert-drive',
    title: ['Heritage desert drive in a classic 4×4', 'رحلة التراث الصحراوية بسيارة كلاسيكية'],
    summary: [
      'Ride through the dunes in a restored open-top classic 4×4, watch a falconry display, and eat at a heritage camp.',
      'تجوّل في الكثبان بسيارة كلاسيكية مكشوفة مُجدَّدة، وشاهد عرض الصقور، وتناول العشاء في مخيم تراثي.',
    ],
    description: [
      'A slower evening about desert life before the city. A restored open-top 4×4 drives you through the dunes at an easy pace. At the heritage camp you watch a falconry display, see how coffee and bread were made, and eat a traditional dinner.',
      'أمسية أهدأ عن حياة الصحراء قبل المدينة. تأخذك سيارة كلاسيكية مكشوفة مُجدَّدة عبر الكثبان بسرعة هادئة. في المخيم التراثي تشاهد عرض الصقور، وترى كيف كانت تُحضَّر القهوة والخبز، وتتناول عشاءً تقليدياً.',
    ],
    highlights: [
      ['Open-top classic 4×4, no dune bashing.', 'سيارة كلاسيكية مكشوفة، بدون تطعيس.'],
      ['Falconry display.', 'عرض الصقور.'],
      ['Traditional dinner.', 'عشاء تقليدي.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup from 15:00.', 'الاستلام من الساعة ٣:٠٠.'],
      ['Classic drive', 'الجولة الكلاسيكية', 'Gentle drive and sunset.', 'قيادة هادئة وغروب.'],
      [
        'Heritage camp',
        'المخيم التراثي',
        'Falconry, crafts, and dinner.',
        'الصقور والحرف والعشاء.',
      ],
    ],
    inclusions: [
      ['Hotel pickup and drop-off.', 'التوصيل من الفندق وإليه.'],
      ['Classic 4×4 drive and falconry display.', 'جولة السيارة الكلاسيكية وعرض الصقور.'],
      ['Traditional dinner and drinks.', 'عشاء تقليدي ومشروبات.'],
    ],
    importantInfo: [
      L(
        'No dune bashing, so it suits older guests and families with young children.',
        'لا يوجد تطعيس، لذلك يناسب كبار السن والعائلات مع الأطفال الصغار.',
      ),
    ],
    durationMinutes: 420,
    imageKey: 'desert-footprints',
    order: 61,
    safari: {
      section: 'private',
      label: L('Gentle and classic', 'هادئ وكلاسيكي'),
      basis: basis.person,
      tags: [
        L('Classic 4×4', 'سيارة كلاسيكية'),
        L('Falconry show', 'عرض الصقور'),
        L('Traditional dinner', 'عشاء تقليدي'),
        tag.pickup,
      ],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Seat in a classic 4×4',
        ar: 'مقعد في سيارة كلاسيكية',
        adult: 49500,
        child: 39500,
        slots: ['15:00'],
        capacity: 16,
      }),
    ],
  }),

  // Camels and falcons
  desertProduct({
    slug: 'falconry-experience',
    title: ['Falconry morning', 'صباح الصقارة'],
    summary: [
      'Meet a falconer, hold a falcon on the glove, watch it fly to the lure, then breakfast in the desert.',
      'تعرّف على صقار، واحمل الصقر على القفاز، وشاهده يطير نحو الطُعم، ثم الفطور في الصحراء.',
    ],
    description: [
      'Falconry has been part of desert life in the Emirates for a very long time. Our falconer explains how the birds are trained and cared for, then flies them over the dunes. Everyone gets a turn holding a falcon on the glove.',
      'الصقارة جزء من حياة الصحراء في الإمارات منذ زمن طويل. يشرح الصقار كيف تُدرَّب الطيور ويُعتنى بها، ثم يطلقها فوق الكثبان. يحصل الجميع على فرصة لحمل الصقر على القفاز.',
    ],
    highlights: [
      ['Hold a falcon on the glove.', 'احمل الصقر على القفاز.'],
      ['Flying display over the dunes.', 'عرض طيران فوق الكثبان.'],
      ['Breakfast after the display.', 'فطور بعد العرض.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup at 07:00.', 'الاستلام الساعة ٧:٠٠.'],
      [
        'Falconer talk',
        'حديث الصقار',
        'How falcons are trained and cared for.',
        'كيف تُدرَّب الصقور ويُعتنى بها.',
      ],
      [
        'Flying and holding',
        'الطيران والحمل',
        'Flying display, then hold a falcon.',
        'عرض طيران ثم حمل الصقر.',
      ],
      ['Breakfast', 'الفطور', 'Breakfast and the drive back.', 'الفطور والعودة.'],
    ],
    inclusions: [
      ['Hotel pickup in a shared vehicle.', 'التوصيل من الفندق في مركبة مشتركة.'],
      ['Falconry talk, display, and handling.', 'حديث الصقارة والعرض والحمل.'],
      ['Breakfast and drinks.', 'الفطور والمشروبات.'],
    ],
    importantInfo: [
      L(
        'The birds are handled by their falconer at all times. Children hold a falcon with an adult.',
        'يتولى الصقار التعامل مع الطيور في كل الأوقات. يحمل الأطفال الصقر بوجود شخص بالغ.',
      ),
    ],
    durationMinutes: 240,
    imageKey: 'falconry',
    order: 70,
    safari: {
      section: 'camel',
      label: L('Hands on', 'تجربة عملية'),
      basis: basis.personOnly,
      tags: [
        L('Hold a falcon', 'احمل الصقر'),
        L('Flying display', 'عرض طيران'),
        tag.breakfast,
        tag.pickup,
      ],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared group',
        ar: 'مجموعة مشتركة',
        adult: 34900,
        child: 24900,
        slots: ['07:00'],
        capacity: 12,
      }),
    ],
  }),

  // Hot air balloon
  desertProduct({
    slug: 'hot-air-balloon-sunrise',
    title: ['Hot air balloon at sunrise', 'منطاد الهواء الساخن عند الشروق'],
    summary: [
      'About an hour in the air as the sun comes up over the desert, then breakfast at camp. Hotel pickup included.',
      'نحو ساعة في الجو مع شروق الشمس فوق الصحراء، ثم الفطور في المخيم. التوصيل من الفندق مشمول.',
    ],
    description: [
      'We collect you in the early hours and drive to the launch site in the desert. You watch the balloon fill, then lift off as the sky gets light. The flight lasts about an hour and goes where the wind takes it. After landing, breakfast is served at a desert camp.',
      'نستلمك في الساعات الأولى ونتوجه إلى موقع الإطلاق في الصحراء. تشاهد المنطاد وهو يمتلئ، ثم ترتفع مع بزوغ الضوء. تستمر الرحلة نحو ساعة وتسير حيث تأخذها الرياح. بعد الهبوط يُقدَّم الفطور في مخيم صحراوي.',
    ],
    highlights: [
      ['About 60 minutes in the air.', 'نحو ٦٠ دقيقة في الجو.'],
      ['Sunrise over the dunes from above.', 'الشروق فوق الكثبان من الأعلى.'],
      ['Breakfast after landing.', 'فطور بعد الهبوط.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup between 04:00 and 05:00.', 'الاستلام بين ٤:٠٠ و٥:٠٠.'],
      ['Launch', 'الإقلاع', 'Safety briefing and inflation.', 'إحاطة السلامة ونفخ المنطاد.'],
      ['Flight', 'الرحلة', 'About an hour over the desert.', 'نحو ساعة فوق الصحراء.'],
      [
        'Breakfast',
        'الفطور',
        'Breakfast at camp, then the drive back.',
        'الفطور في المخيم ثم العودة.',
      ],
    ],
    inclusions: [
      ['Hotel pickup and drop-off.', 'التوصيل من الفندق وإليه.'],
      ['Balloon flight with a licensed pilot.', 'رحلة المنطاد مع طيار مرخّص.'],
      ['Breakfast and drinks.', 'الفطور والمشروبات.'],
    ],
    importantInfo: [
      L(
        'Flights depend on the wind. If the pilot cancels, you can rebook or get a full refund.',
        'تعتمد الرحلات على الرياح. إذا ألغى الطيار الرحلة يمكنك إعادة الحجز أو استرداد المبلغ كاملاً.',
      ),
      L(
        'Children must be 5 or older. Not suitable during pregnancy.',
        'يجب أن يكون عمر الطفل ٥ سنوات أو أكثر. غير مناسب أثناء الحمل.',
      ),
    ],
    durationMinutes: 300,
    imageKey: 'balloon',
    featured: true,
    order: 80,
    safari: {
      section: 'balloon',
      label: L('Sunrise flight', 'رحلة الشروق'),
      basis: basis.personOnly,
      tags: [
        L('About 60 mins flight', 'نحو ٦٠ دقيقة طيران'),
        tag.pickup,
        tag.breakfast,
        L('Licensed pilot', 'طيار مرخّص'),
      ],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared basket',
        ar: 'سلة مشتركة',
        adult: 109500,
        child: 95000,
        slots: ['04:30'],
        allowInfant: false,
        capacity: 20,
        cutoffMinutes: 720,
      }),
      unit('private', ['Private basket', 'سلة خاصة'], 649000, 4, ['04:30'], {
        kind: 'vip',
        minPax: 2,
        capacity: 1,
      }),
    ],
  }),

  desertProduct({
    slug: 'balloon-safari-combo',
    title: ['Hot air balloon and desert safari combo', 'باقة منطاد الهواء الساخن وسفاري الصحراء'],
    summary: [
      'A sunrise balloon flight, a falconry display, a gourmet breakfast at camp, and a drive in a classic Land Rover.',
      'رحلة منطاد عند الشروق وعرض صقور وفطور فاخر في المخيم وجولة بسيارة لاند روفر كلاسيكية.',
    ],
    description: [
      'The big morning. After about an hour in the air at sunrise, you land in the desert, watch the falcons fly, sit down to a gourmet breakfast at camp, and ride back across the sand in a classic Land Rover.',
      'صباح استثنائي. بعد نحو ساعة في الجو عند الشروق، تهبط في الصحراء وتشاهد الصقور تحلّق، ثم تتناول فطوراً فاخراً في المخيم، وتعود عبر الرمال بسيارة لاند روفر كلاسيكية.',
    ],
    highlights: [
      ['Sunrise balloon flight, about 60 minutes.', 'رحلة منطاد عند الشروق، نحو ٦٠ دقيقة.'],
      ['Falconry display after landing.', 'عرض صقور بعد الهبوط.'],
      [
        'Gourmet breakfast and a classic Land Rover drive.',
        'فطور فاخر وجولة بسيارة لاند روفر كلاسيكية.',
      ],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup between 04:00 and 05:00.', 'الاستلام بين ٤:٠٠ و٥:٠٠.'],
      [
        'Flight',
        'الرحلة',
        'About an hour over the dunes at sunrise.',
        'نحو ساعة فوق الكثبان عند الشروق.',
      ],
      ['Falcons', 'الصقور', 'Falconry display in the desert.', 'عرض صقور في الصحراء.'],
      [
        'Breakfast',
        'الفطور',
        'Gourmet breakfast at camp, then the drive back.',
        'فطور فاخر في المخيم ثم العودة.',
      ],
    ],
    inclusions: [
      ['Hotel pickup and drop-off.', 'التوصيل من الفندق وإليه.'],
      ['Balloon flight with a licensed pilot.', 'رحلة المنطاد مع طيار مرخّص.'],
      [
        'Falconry display, gourmet breakfast, classic Land Rover drive.',
        'عرض الصقور وفطور فاخر وجولة لاند روفر كلاسيكية.',
      ],
    ],
    importantInfo: [
      L(
        'Flights depend on the wind. If the pilot cancels, you can rebook or get a full refund.',
        'تعتمد الرحلات على الرياح. إذا ألغى الطيار الرحلة يمكنك إعادة الحجز أو استرداد المبلغ كاملاً.',
      ),
      L('Children must be 5 or older.', 'يجب أن يكون عمر الطفل ٥ سنوات أو أكثر.'),
    ],
    durationMinutes: 360,
    imageKey: 'balloon',
    order: 81,
    safari: {
      section: 'balloon',
      label: L('Combo', 'باقة'),
      basis: basis.personOnly,
      tags: [
        L('Sunrise flight', 'رحلة الشروق'),
        L('Falconry', 'الصقارة'),
        L('Gourmet breakfast', 'فطور فاخر'),
        L('Classic Land Rover', 'لاند روفر كلاسيكية'),
      ],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Shared basket',
        ar: 'سلة مشتركة',
        adult: 129500,
        child: 109500,
        slots: ['04:30'],
        allowInfant: false,
        capacity: 16,
        cutoffMinutes: 720,
      }),
    ],
  }),
  desertProduct({
    slug: 'extreme-adrenaline-pack',
    title: ['Extreme adrenaline pack', 'باقة الأدرينالين القصوى'],
    summary: [
      'Dune buggy, quad bike, sandboarding, and dune bashing in one afternoon, with hotel pickup.',
      'باغي الكثبان والدراجة الرباعية والتزلج على الرمال والتطعيس في فترة واحدة، مع التوصيل من الفندق.',
    ],
    description: [
      'Everything fast in one trip. You drive a 1000cc buggy for 30 minutes and ride a quad for 30 minutes behind a guide, then join the 4×4 for dune bashing and a sandboarding stop at sunset.',
      'كل ما هو سريع في رحلة واحدة. تقود باغي ١٠٠٠ سي سي لمدة ٣٠ دقيقة وتركب الدراجة الرباعية ٣٠ دقيقة خلف المرشد، ثم تنضم إلى سيارة الدفع الرباعي للتطعيس والتزلج عند الغروب.',
    ],
    highlights: [
      ['30 minutes buggy and 30 minutes quad.', '٣٠ دقيقة باغي و٣٠ دقيقة دراجة رباعية.'],
      ['Dune bashing and sandboarding at sunset.', 'التطعيس والتزلج على الرمال عند الغروب.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup at 14:00.', 'الاستلام الساعة ٢:٠٠.'],
      [
        'Buggy and quad',
        'الباغي والدراجة',
        '30 minutes each, behind your guide.',
        '٣٠ دقيقة لكل منهما خلف المرشد.',
      ],
      [
        'Dune bashing',
        'التطعيس',
        'High dunes in a 4×4, then sandboarding.',
        'كثبان عالية بسيارة دفع رباعي، ثم التزلج.',
      ],
    ],
    inclusions: [
      ['Hotel pickup and drop-off.', 'التوصيل من الفندق وإليه.'],
      [
        'Shared 1000cc buggy (2 per buggy) and your own quad.',
        'باغي ١٠٠٠ سي سي مشترك (شخصان لكل باغي) ودراجة رباعية خاصة بك.',
      ],
      [
        'Dune bashing, sandboarding, helmet, goggles, and water.',
        'التطعيس والتزلج والخوذة والنظارات والماء.',
      ],
    ],
    importantInfo: driverRules,
    durationMinutes: 360,
    imageKey: 'dune-buggy',
    order: 36,
    safari: {
      section: 'buggy',
      label: L('All-in thrills', 'كل الإثارة'),
      basis: basis.personOnly,
      tags: [
        L('Dune buggy', 'باغي الكثبان'),
        L('Quad bike', 'دراجة رباعية'),
        tag.sandboarding,
        L('Dune bashing', 'التطعيس'),
        tag.pickup,
      ],
    },
    variants: [
      sharedVariant({
        slug: 'shared',
        en: 'Adult rider',
        ar: 'سائق بالغ',
        adult: 59900,
        child: 0,
        slots: ['14:00'],
        allowChild: false,
        allowInfant: false,
        capacity: 12,
      }),
    ],
  }),

  // Dinner only
  desertProduct({
    slug: 'desert-camp-dinner',
    title: ['Desert camp dinner, no dune drive', 'عشاء في مخيم الصحراء، بدون قيادة على الكثبان'],
    summary: [
      'Skip the bumpy drive. Go straight to camp for a camel ride, BBQ dinner, and live shows. Transfer or self-drive.',
      'تخطَّ القيادة المتقلبة. توجّه مباشرة إلى المخيم لركوب الجمل وعشاء الشواء والعروض الحية. مع النقل أو بسيارتك.',
    ],
    description: [
      'Everything at camp, without the dune drive. It suits older guests, families with babies, and anyone who gets car sick. Take our shared transfer on the main road, or drive yourself and meet us at camp.',
      'كل ما في المخيم، بدون القيادة على الكثبان. يناسب كبار السن والعائلات مع الرضع ومن يعاني من دوار الحركة. استخدم نقلنا المشترك على الطريق الرئيسي، أو قُد سيارتك وقابلنا في المخيم.',
    ],
    highlights: [
      ['No dune drive.', 'بدون قيادة على الكثبان.'],
      ['Suits all ages.', 'يناسب جميع الأعمار.'],
      ['Self-drive option.', 'خيار القيادة الذاتية.'],
    ],
    itinerary: [
      [
        'Transfer',
        'النقل',
        'Pickup at 17:30, or arrive at camp by 18:30.',
        'الاستلام الساعة ٥:٣٠ أو الوصول إلى المخيم قبل ٦:٣٠.',
      ],
      [
        'Camp',
        'المخيم',
        'Camel ride, henna, and Arabic coffee.',
        'ركوب الجمل والحناء والقهوة العربية.',
      ],
      [
        'Dinner and shows',
        'العشاء والعروض',
        'BBQ buffet and three live shows.',
        'بوفيه شواء وثلاثة عروض حية.',
      ],
    ],
    inclusions: [
      [
        'Shared transfer on the main road, if chosen.',
        'نقل مشترك على الطريق الرئيسي، عند اختياره.',
      ],
      ['Camel ride, henna, and Arabic coffee.', 'ركوب الجمل والحناء والقهوة العربية.'],
      ['BBQ buffet, drinks, and live shows.', 'بوفيه شواء ومشروبات وعروض حية.'],
    ],
    importantInfo: [
      L(
        'Self-drive guests get the camp location on WhatsApp after booking.',
        'يحصل ضيوف القيادة الذاتية على موقع المخيم عبر واتساب بعد الحجز.',
      ),
    ],
    durationMinutes: 240,
    imageKey: 'campfire',
    order: 90,
    safari: {
      section: 'dinner',
      label: L('Gentle option', 'خيار هادئ'),
      basis: basis.personOnly,
      tags: [
        L('No dune drive', 'بدون قيادة على الكثبان'),
        tag.camel,
        tag.bbq,
        tag.shows(3),
        L('Self-drive option', 'خيار القيادة الذاتية'),
      ],
    },
    variants: [
      sharedVariant({
        slug: 'transfer',
        en: 'With shared transfer',
        ar: 'مع نقل مشترك',
        adult: 9900,
        child: 7900,
        slots: ['17:30'],
        capacity: 40,
      }),
      sharedVariant({
        slug: 'self-drive',
        en: 'Self-drive, meet at camp',
        ar: 'قيادة ذاتية، اللقاء في المخيم',
        adult: 5900,
        child: 3900,
        slots: ['18:30'],
        capacity: 40,
        cutoffMinutes: 60,
      }),
    ],
  }),

  // Beyond Dubai
  desertProduct({
    slug: 'hatta-mountain-day-trip',
    title: ['Hatta mountains day trip', 'رحلة يوم إلى جبال حتا'],
    summary: [
      'A private day in the Hajar mountains: Hatta dam, the heritage village, and mountain viewpoints.',
      'يوم خاص في جبال الحجر: سد حتا والقرية التراثية ونقاط المشاهدة الجبلية.',
    ],
    description: [
      'Swap the sand for rock. Your private 4×4 drives east to Hatta, about 90 minutes from Dubai. You see the turquoise dam, walk through the restored heritage village, and stop at viewpoints in the mountains. Kayaking on the dam can be added.',
      'استبدل الرمال بالصخور. تتجه سيارتك الخاصة شرقاً إلى حتا، على بعد نحو ٩٠ دقيقة من دبي. تشاهد السد الفيروزي، وتتجول في القرية التراثية المُرمَّمة، وتتوقف عند نقاط المشاهدة في الجبال. يمكن إضافة التجديف بالكاياك في السد.',
    ],
    highlights: [
      ['Hatta dam and heritage village.', 'سد حتا والقرية التراثية.'],
      ['Private 4×4 and driver for the day.', 'سيارة دفع رباعي خاصة وسائق طوال اليوم.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup at 08:00.', 'الاستلام الساعة ٨:٠٠.'],
      ['Hatta dam', 'سد حتا', 'Viewpoint and optional kayak.', 'نقطة مشاهدة وكاياك اختياري.'],
      [
        'Heritage village',
        'القرية التراثية',
        'Walk through the old village.',
        'جولة في القرية القديمة.',
      ],
      ['Return', 'العودة', 'Back in Dubai by about 17:00.', 'العودة إلى دبي نحو الساعة ٥:٠٠ مساءً.'],
    ],
    inclusions: [
      ['Private 4×4 and driver with hotel pickup.', 'سيارة خاصة وسائق مع التوصيل من الفندق.'],
      ['Water and soft drinks.', 'ماء ومشروبات غازية.'],
    ],
    exclusions: [['Lunch and kayak hire, unless added.', 'الغداء واستئجار الكاياك، ما لم يُضافا.']],
    importantInfo: [
      L('Bring your passport or Emirates ID.', 'أحضر جواز سفرك أو الهوية الإماراتية.'),
    ],
    durationMinutes: 540,
    imageKey: 'hatta',
    order: 100,
    safari: {
      section: 'trips',
      label: L('Mountains', 'الجبال'),
      basis: basis.car,
      tags: [
        tag.private4x4,
        L('Hatta dam', 'سد حتا'),
        L('Heritage village', 'القرية التراثية'),
        tag.privatePickup,
      ],
    },
    variants: [privateCar(119900, ['08:00'])],
    addons: [
      {
        slug: 'kayak',
        name: L('Kayak on Hatta dam, 1 hour (per kayak)', 'كاياك في سد حتا، ساعة (لكل قارب)'),
        priceMinor: 15000,
        perPax: false,
        maxQty: 6,
      },
    ],
  }),
  desertProduct({
    slug: 'fossil-rock-4x4-trip',
    citySlug: 'sharjah',
    title: ['Fossil Rock and red dunes 4×4 trip', 'رحلة صخرة الحفريات والكثبان الحمراء'],
    summary: [
      'A private 4×4 trip into the Sharjah desert: tall red dunes, Fossil Rock, and the open valleys around Mleiha.',
      'رحلة خاصة بسيارة دفع رباعي في صحراء الشارقة: كثبان حمراء عالية وصخرة الحفريات والوديان المفتوحة حول مليحة.',
    ],
    description: [
      'Fossil Rock stands above the dunes in Sharjah, and its limestone holds fossils from when the area was under the sea. Your driver crosses the red dunes to reach it, with time to climb the lower slopes and take photos.',
      'تقف صخرة الحفريات فوق الكثبان في الشارقة، وتحمل صخورها الكلسية حفريات من زمن كانت فيه المنطقة تحت البحر. يعبر سائقك الكثبان الحمراء للوصول إليها، مع وقت لصعود المنحدرات السفلى والتقاط الصور.',
    ],
    highlights: [
      ['Tall red dunes.', 'كثبان حمراء عالية.'],
      ['Fossil Rock and its sea fossils.', 'صخرة الحفريات وحفرياتها البحرية.'],
    ],
    itinerary: [
      [
        'Pickup',
        'الاستلام',
        'Pickup at 14:00 in Dubai or Sharjah.',
        'الاستلام الساعة ٢:٠٠ في دبي أو الشارقة.',
      ],
      [
        'Red dunes',
        'الكثبان الحمراء',
        'Dune drive to Fossil Rock.',
        'قيادة على الكثبان إلى صخرة الحفريات.',
      ],
      ['Fossil Rock', 'صخرة الحفريات', 'Walk, photos, and sunset.', 'مشي وصور وغروب.'],
    ],
    inclusions: [
      ['Private 4×4 and driver with hotel pickup.', 'سيارة خاصة وسائق مع التوصيل من الفندق.'],
      ['Water, soft drinks, and snacks.', 'ماء ومشروبات غازية ووجبات خفيفة.'],
    ],
    pickupZones: [L('Dubai and Sharjah', 'دبي والشارقة')],
    durationMinutes: 360,
    imageKey: 'desert-footprints',
    order: 101,
    safari: {
      section: 'trips',
      label: L('Off the beaten track', 'بعيداً عن الزحام'),
      basis: basis.car,
      tags: [
        tag.private4x4,
        L('Fossil Rock', 'صخرة الحفريات'),
        L('Red dunes', 'الكثبان الحمراء'),
        L('Sunset', 'الغروب'),
      ],
    },
    variants: [privateCar(89900, ['14:00'])],
  }),
  desertProduct({
    slug: 'liwa-big-dunes-trip',
    citySlug: 'abu-dhabi',
    title: ['Liwa big dunes day trip', 'رحلة يوم إلى كثبان ليوا الكبيرة'],
    summary: [
      'A full private day to the edge of the Empty Quarter, where the dunes are some of the tallest in the world.',
      'يوم خاص كامل إلى حافة الربع الخالي، حيث الكثبان من بين الأعلى في العالم.',
    ],
    description: [
      'Liwa sits at the edge of the Rub al Khali, the Empty Quarter. The drive from Abu Dhabi passes date farms and small oasis towns before the dunes rise up. Your driver takes you to the big dunes for photos and sunset before the drive back.',
      'تقع ليوا على حافة الربع الخالي. يمر الطريق من أبوظبي بمزارع النخيل وبلدات الواحات الصغيرة قبل أن ترتفع الكثبان. يأخذك سائقك إلى الكثبان الكبيرة للصور والغروب قبل العودة.',
    ],
    highlights: [
      ['Edge of the Empty Quarter.', 'حافة الربع الخالي.'],
      ['Oasis towns and date farms.', 'بلدات الواحات ومزارع النخيل.'],
    ],
    itinerary: [
      ['Pickup', 'الاستلام', 'Pickup at 08:00 in Abu Dhabi.', 'الاستلام الساعة ٨:٠٠ في أبوظبي.'],
      ['Liwa oasis', 'واحة ليوا', 'Date farms and the old fort.', 'مزارع النخيل والحصن القديم.'],
      [
        'Big dunes',
        'الكثبان الكبيرة',
        'Dune drive, photos, and sunset.',
        'قيادة على الكثبان وصور وغروب.',
      ],
    ],
    inclusions: [
      ['Private 4×4 and driver with hotel pickup.', 'سيارة خاصة وسائق مع التوصيل من الفندق.'],
      ['Water, soft drinks, and snacks.', 'ماء ومشروبات غازية ووجبات خفيفة.'],
    ],
    exclusions: [['Lunch.', 'الغداء.']],
    pickupZones: [
      L('Abu Dhabi city', 'مدينة أبوظبي'),
      L('Dubai for an extra charge', 'دبي مقابل رسوم إضافية'),
    ],
    durationMinutes: 720,
    imageKey: 'sunrise-dunes',
    order: 102,
    safari: {
      section: 'trips',
      label: L('Full day', 'يوم كامل'),
      basis: basis.car,
      tags: [
        tag.private4x4,
        L('Empty Quarter', 'الربع الخالي'),
        L('Oasis', 'الواحة'),
        L('Sunset', 'الغروب'),
      ],
    },
    variants: [privateCar(189900, ['08:00'])],
  }),
];
