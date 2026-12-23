import Image from 'next/image';
import { cn } from '@/lib/cn';

/** Library photos live in public/images/<key>.jpg. See public/images/CREDITS.md. */
export const PHOTOS = new Set([
  'dirt-bike',
  'fat-bike',
  'horse-riding',
  'oryx',
  'paramotor',
  'skydiving',
  'helicopter',
  'henna',
  'arabic-costume',
  'coffee-dates',
  'shisha',
  'bbq-grill',
  'belly-dance',
  'fire-show',
  'glamping',
  'desert-campfire',
  'camel-caravan',
  'dune-cars',
  'safari-guests',
  'stargazing',
  'dune-meditation',
  'sand-slide',
  'campfire',
  'dune-convoy',
  'hatta',
  'sunrise-dunes',
  'lantern-camp',
  'desert-dinner',
  'falconry',
  'quad-bike',
  'airport',
  'balloon',
  'bmw',
  'burj-khalifa',
  'camel',
  'camry',
  'chauffeur',
  'coaster',
  'desert-camp',
  'desert-footprints',
  'downtown-burj',
  'dubai-frame',
  'dubai-marina',
  'dubai-night',
  'dune-bashing',
  'dune-buggy',
  'interior',
  'land-cruiser',
  'museum-future',
  'patrol',
  'range-rover',
  'rolls-royce',
  's-class',
  'sandboarding',
  'sedan',
  'sprinter',
  'staria',
  'suv',
  'van',
]);

export function ExperiencePhoto({
  kind,
  title,
  sizes = '(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw',
  priority = false,
  className,
}: {
  kind: string;
  title: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  // Admin uploads (/v1/assets/<id>) and https links are used as given.
  const external = kind.startsWith('/v1/assets/') || kind.startsWith('https://');
  if (!external && !PHOTOS.has(kind)) {
    return (
      <div
        role="img"
        aria-label={title}
        className={cn(
          'h-full w-full bg-[linear-gradient(160deg,var(--brand-700),var(--gold))]',
          className,
        )}
      />
    );
  }
  return (
    <Image
      src={external ? kind : `/images/${kind}.jpg`}
      alt={title}
      fill
      sizes={sizes}
      priority={priority}
      className={cn('object-cover', className)}
    />
  );
}
