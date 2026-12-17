/**
 * Structure of the desert home page: which photo, video, product and filter each block uses.
 * All visible text lives in messages/{en,ar}.json under "landing". Prices come from the catalog.
 */

/** Hero counters. Replace with your real, provable figures before launch. */
export const HERO_STATS = [
  { key: 'adventurers', value: 50000, decimals: 0, suffix: '+' },
  { key: 'activities', value: 15, decimals: 0, suffix: '+' },
  { key: 'rating', value: 4.9, decimals: 1, suffix: '★' },
  { key: 'years', value: 10, decimals: 0, suffix: '+' },
] as const;

/**
 * Hero tiles: each one links to a catalog product. Names and details come from the existing
 * `landing.packages.items` / `landing.adventures.items` messages; prices come from the catalog.
 */
export const HERO_TILES: {
  key: string;
  from: 'packages' | 'adventures';
  image: string;
  slug: string;
  /** In-page anchor on the product page, used when the catalog has no separate product yet. */
  anchor?: string;
}[] = [
  { key: 'evening', from: 'packages', image: 'dune-cars', slug: 'classic-evening-safari' },
  { key: 'morning', from: 'packages', image: 'sunrise-dunes', slug: 'private-morning-safari' },
  { key: 'overnight', from: 'packages', image: 'glamping', slug: 'overnight-desert-camp' },
  { key: 'quad', from: 'adventures', image: 'quad-bike', slug: 'quad-bike-session' },
  {
    key: 'duneBashing',
    from: 'adventures',
    image: 'dune-bashing',
    slug: 'classic-evening-safari',
    // TODO(owner): no separate dune-bashing product in the catalog; links to the evening safari.
    anchor: 'dune-bashing',
  },
  { key: 'vip', from: 'packages', image: 'desert-dinner', slug: 'vip-evening-safari' },
];

export const ADVENTURE_TABS = [
  'all',
  'extreme',
  'classic',
  'cultural',
  'sky',
  'night',
  'family',
] as const;
export type AdventureTab = (typeof ADVENTURE_TABS)[number];
type Group = Exclude<AdventureTab, 'all' | 'family'>;

/**
 * product: sold on its own, price and link from that product.
 * included: part of a package, links to that package's product.
 * request: not on the booking engine yet, enquiry by WhatsApp.
 */
export type Booking =
  | { kind: 'product'; slug: string }
  | { kind: 'included'; slug: string; pkg: PackageKey }
  | { kind: 'request' };

export interface Adventure {
  key: string;
  group: Group;
  family: boolean;
  /** 0 hides the flames. */
  thrill: 0 | 1 | 2 | 3 | 4 | 5;
  image: string;
  /** Short clip played on hover, from public/videos. */
  video?: string;
  hasDuration: boolean;
  booking: Booking;
}

const included = (pkg: PackageKey): Booking => ({
  kind: 'included',
  slug: PACKAGES.find((item) => item.key === pkg)!.slug,
  pkg,
});
const request: Booking = { kind: 'request' };

export const PACKAGE_KEYS = [
  'morning',
  'evening',
  'overnight',
  'vip',
  'balloon',
  'extreme',
] as const;
export type PackageKey = (typeof PACKAGE_KEYS)[number];

/** "Who is coming?" filter chips on the home packages. `all` is not a tag. */
export const AUDIENCES = ['family', 'couples', 'thrill', 'luxury', 'overnight'] as const;
export type Audience = (typeof AUDIENCES)[number];

export const PACKAGES: {
  key: PackageKey;
  /** Which guests the package suits (drives the filter chips). */
  audiences: Audience[];
  slug: string;
  image: string;
  popular?: boolean;
  icons: string[];
}[] = [
  {
    key: 'morning',
    audiences: ['couples', 'thrill'],
    slug: 'private-morning-safari',
    image: 'sunrise-dunes',
    icons: ['clock', 'car', 'board', 'camel', 'bike'],
  },
  {
    key: 'evening',
    audiences: ['family', 'couples', 'thrill'],
    slug: 'classic-evening-safari',
    image: 'dune-cars',
    popular: true,
    icons: [
      'clock',
      'car',
      'sunset',
      'camel',
      'board',
      'utensils',
      'music',
      'flame',
      'hand',
      'wind',
    ],
  },
  {
    key: 'overnight',
    audiences: ['couples', 'luxury', 'overnight'],
    slug: 'overnight-desert-camp',
    image: 'glamping',
    icons: ['moon', 'tent', 'star', 'sunrise', 'coffee'],
  },
  {
    key: 'vip',
    audiences: ['couples', 'luxury'],
    slug: 'vip-evening-safari',
    image: 'desert-dinner',
    icons: ['car', 'crown', 'utensils', 'camera'],
  },
  {
    key: 'balloon',
    audiences: ['couples', 'luxury'],
    slug: 'balloon-safari-combo',
    image: 'balloon',
    icons: ['balloon', 'bird', 'coffee', 'car'],
  },
  {
    key: 'extreme',
    audiences: ['thrill'],
    slug: 'extreme-adrenaline-pack',
    image: 'dune-buggy',
    icons: ['gauge', 'bike', 'board', 'car'],
  },
];

export const ADVENTURES: Adventure[] = [
  // Extreme
  {
    key: 'duneBashing',
    group: 'extreme',
    family: false,
    thrill: 5,
    image: 'dune-bashing',
    video: 'hero-dune-bashing',
    hasDuration: true,
    booking: { kind: 'product', slug: 'classic-evening-safari' },
  },
  {
    key: 'quad',
    group: 'extreme',
    family: false,
    thrill: 4,
    image: 'quad-bike',
    video: 'quad-bikes',
    hasDuration: true,
    booking: { kind: 'product', slug: 'quad-bike-session' },
  },
  {
    key: 'buggy',
    group: 'extreme',
    family: false,
    thrill: 5,
    image: 'dune-buggy',
    video: 'buggies',
    hasDuration: true,
    booking: { kind: 'product', slug: 'buggy-1000cc-two-seat' },
  },
  {
    key: 'motocross',
    group: 'extreme',
    family: false,
    thrill: 5,
    image: 'dirt-bike',
    hasDuration: true,
    booking: request,
  },
  {
    key: 'sandboarding',
    group: 'extreme',
    family: true,
    thrill: 3,
    image: 'sandboarding',
    hasDuration: true,
    booking: { kind: 'product', slug: 'morning-dunes-sandboarding' },
  },
  {
    key: 'sandSkiing',
    group: 'extreme',
    family: false,
    thrill: 3,
    image: 'sand-slide',
    hasDuration: true,
    booking: request,
  },
  {
    key: 'fatBike',
    group: 'extreme',
    family: false,
    thrill: 3,
    image: 'fat-bike',
    hasDuration: true,
    booking: request,
  },
  // Classic
  {
    key: 'camel',
    group: 'classic',
    family: true,
    thrill: 1,
    image: 'camel-caravan',
    video: 'camels-sunset',
    hasDuration: true,
    booking: { kind: 'product', slug: 'sunset-camel-trek' },
  },
  {
    key: 'horse',
    group: 'classic',
    family: false,
    thrill: 2,
    image: 'horse-riding',
    hasDuration: true,
    booking: request,
  },
  {
    key: 'sunsetPhoto',
    group: 'classic',
    family: true,
    thrill: 1,
    image: 'desert-footprints',
    video: 'dune-drone',
    hasDuration: true,
    booking: included('evening'),
  },
  {
    key: 'wildlife',
    group: 'classic',
    family: true,
    thrill: 1,
    image: 'oryx',
    hasDuration: true,
    booking: request,
  },
  // Sky
  {
    key: 'balloon',
    group: 'sky',
    family: true,
    thrill: 2,
    image: 'balloon',
    hasDuration: true,
    booking: { kind: 'product', slug: 'hot-air-balloon-sunrise' },
  },
  {
    key: 'paramotor',
    group: 'sky',
    family: false,
    thrill: 4,
    image: 'paramotor',
    hasDuration: true,
    booking: request,
  },
  {
    key: 'skydiving',
    group: 'sky',
    family: false,
    thrill: 5,
    image: 'skydiving',
    hasDuration: false,
    booking: request,
  },
  {
    key: 'helicopter',
    group: 'sky',
    family: true,
    thrill: 2,
    image: 'helicopter',
    hasDuration: false,
    booking: request,
  },
  // Cultural
  {
    key: 'falconry',
    group: 'cultural',
    family: true,
    thrill: 1,
    image: 'falconry',
    hasDuration: false,
    booking: { kind: 'product', slug: 'falconry-experience' },
  },
  {
    key: 'henna',
    group: 'cultural',
    family: true,
    thrill: 0,
    image: 'henna',
    hasDuration: false,
    booking: included('evening'),
  },
  {
    key: 'costume',
    group: 'cultural',
    family: true,
    thrill: 0,
    image: 'arabic-costume',
    hasDuration: false,
    booking: included('evening'),
  },
  {
    key: 'coffee',
    group: 'cultural',
    family: true,
    thrill: 0,
    image: 'coffee-dates',
    hasDuration: false,
    booking: included('evening'),
  },
  {
    key: 'shisha',
    group: 'cultural',
    family: false,
    thrill: 0,
    image: 'shisha',
    hasDuration: false,
    booking: included('evening'),
  },
  // Night and camp
  {
    key: 'bbq',
    group: 'night',
    family: true,
    thrill: 0,
    image: 'bbq-grill',
    hasDuration: false,
    booking: included('evening'),
  },
  {
    key: 'tanoura',
    group: 'night',
    family: true,
    thrill: 0,
    image: 'desert-dinner',
    video: 'camp-lanterns',
    hasDuration: false,
    booking: included('evening'),
  },
  {
    key: 'bellyDance',
    group: 'night',
    family: false,
    thrill: 0,
    image: 'belly-dance',
    hasDuration: false,
    booking: included('evening'),
  },
  {
    key: 'fireShow',
    group: 'night',
    family: true,
    thrill: 0,
    image: 'fire-show',
    hasDuration: false,
    booking: included('evening'),
  },
  {
    key: 'stargazing',
    group: 'night',
    family: true,
    thrill: 1,
    image: 'stargazing',
    video: 'starry-night',
    hasDuration: false,
    booking: included('overnight'),
  },
  {
    key: 'overnight',
    group: 'night',
    family: true,
    thrill: 2,
    image: 'glamping',
    video: 'camp-lanterns',
    hasDuration: false,
    booking: { kind: 'product', slug: 'overnight-desert-camp' },
  },
  {
    key: 'yoga',
    group: 'night',
    family: false,
    thrill: 0,
    image: 'dune-meditation',
    hasDuration: false,
    booking: request,
  },
  {
    key: 'campfire',
    group: 'night',
    family: true,
    thrill: 0,
    image: 'desert-campfire',
    hasDuration: false,
    booking: included('overnight'),
  },
];

export const GALLERY_TABS = ['all', 'adventure', 'camp', 'sunset', 'night', 'guests'] as const;
export type GalleryTab = (typeof GALLERY_TABS)[number];

/** Guest photos go in with category "guests" once you have them, with the guests' permission. */
export const GALLERY: { image: string; category: Exclude<GalleryTab, 'all'>; tall?: boolean }[] = [
  { image: 'dune-bashing', category: 'adventure', tall: true },
  { image: 'camel-caravan', category: 'sunset' },
  { image: 'desert-camp', category: 'camp' },
  { image: 'quad-bike', category: 'adventure' },
  { image: 'stargazing', category: 'night', tall: true },
  { image: 'sunrise-dunes', category: 'sunset' },
  { image: 'fire-show', category: 'night' },
  { image: 'dune-buggy', category: 'adventure' },
  { image: 'glamping', category: 'camp', tall: true },
  { image: 'balloon', category: 'sunset' },
  { image: 'lantern-camp', category: 'camp' },
  { image: 'sandboarding', category: 'adventure' },
  { image: 'desert-campfire', category: 'night' },
  { image: 'dune-convoy', category: 'adventure', tall: true },
  { image: 'desert-dinner', category: 'camp' },
  { image: 'desert-footprints', category: 'sunset' },
  { image: 'falconry', category: 'adventure', tall: true },
  { image: 'coffee-dates', category: 'camp' },
  { image: 'camel', category: 'sunset' },
  { image: 'belly-dance', category: 'night', tall: true },
  { image: 'bbq-grill', category: 'camp' },
  { image: 'henna', category: 'camp', tall: true },
  { image: 'oryx', category: 'adventure', tall: true },
];

export const TIMELINE_STEPS = 10;

export const SAFETY_ITEMS = [
  'licensed',
  'rollCage',
  'firstAid',
  'insured',
  'guides',
  'support',
] as const;

export const FAQ_COUNT = 8;
/** Questions the home page shows (indexes into `landing.faq.items`), in board order. */
export const FAQ_HOME = [0, 1, 2, 3, 6] as const;

/** Rows in the listing's compare table (board shows six). Change the count here. */
export const COMPARE_MAX = 6;

/**
 * Extra photos for a product's gallery, by product slug (keys of public/images). The catalog holds
 * one photo per product, so this ships empty and the gallery shows that single photo. Add a slug
 * here only with photos that really show that product.
 */
export const PRODUCT_EXTRA_PHOTOS: Record<string, readonly string[]> = {};

/**
 * Whether the booking email is known to be delivered. The API attempts it for every order but only
 * writes a file when SMTP is unavailable, so the confirmation says "ready to download" until the
 * owner confirms email delivery in production. Flip to true then.
 */
export const ORDER_EMAIL_SENT = false;
