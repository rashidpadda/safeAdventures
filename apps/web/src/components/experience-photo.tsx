import Image from 'next/image';
import { cn } from '@/lib/cn';

/** Photos live in public/images/<key>.jpg. See public/images/CREDITS.md. */
const PHOTOS = new Set([
  'balloon',
  'bmw',
  'burj-khalifa',
  'camel',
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
  'museum-future',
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
  if (!PHOTOS.has(kind)) {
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
      src={`/images/${kind}.jpg`}
      alt={title}
      fill
      sizes={sizes}
      priority={priority}
      className={cn('object-cover', className)}
    />
  );
}
