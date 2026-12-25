import { ArrowUpRight, Tag } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { photoSrc } from '@/lib/media';

/**
 * One experience tile of the dark mosaic: photo, a "In <package>" / "Book separately" label at the
 * top and the name at the bottom. `children` is the link or button wrapper's content slot; the
 * caller supplies the interactive element through `render`.
 */
export function AdventureTile({
  image,
  name,
  label,
  big = false,
  position = '50% 55%',
  render,
  className,
}: {
  image: string;
  name: string;
  label: ReactNode;
  big?: boolean;
  position?: string;
  render: (inner: ReactNode, className: string) => ReactNode;
  className?: string;
}) {
  const inner = (
    <>
      <Image
        src={photoSrc(image)}
        alt=""
        fill
        sizes={big ? '(min-width:1024px) 520px, 50vw' : '(min-width:1024px) 320px, 50vw'}
        style={{ objectPosition: position }}
        className="object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <span
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,42,46,0.2)_0%,rgba(10,42,46,0)_30%,rgba(10,42,46,0.85)_100%)]"
      />
      <span className="absolute start-3 top-3 inline-flex min-h-7 max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-2xl bg-ink-deep/70 px-3 py-1 text-[11px] font-medium leading-tight text-peach lg:start-4 lg:top-4 lg:min-h-8 lg:gap-[7px] lg:px-3.5 lg:text-xs">
        <Tag className="h-3 w-3 shrink-0" aria-hidden />
        <span className="min-w-0">{label}</span>
      </span>
      <span className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3 text-white lg:inset-x-[22px] lg:bottom-5">
        <span
          className={cn(
            'min-w-0 break-words text-[15px] font-bold leading-[1.15] tracking-tight min-[390px]:text-lg sm:text-[22px]',
            big && 'lg:text-[32px]',
          )}
        >
          {name}
        </span>
        <span
          aria-hidden
          className={cn(
            'hidden shrink-0 place-items-center rounded-full bg-white/15 xl:grid xl:h-[38px] xl:w-[38px]',
            big && 'xl:h-[46px] xl:w-[46px]',
          )}
        >
          <ArrowUpRight className="h-5 w-5 rtl:-scale-x-100" />
        </span>
      </span>
    </>
  );
  return (
    <div
      className={cn(
        'h-[218px] rounded-3xl lg:h-full lg:rounded-[30px] lg:bg-white/5 lg:p-1.5 lg:shadow-[0_0_0_1px_rgba(255,255,255,0.1)]',
        className,
      )}
    >
      {render(
        inner,
        'group relative block h-full overflow-hidden rounded-3xl bg-ink shadow-[0_0_0_1px_rgba(255,255,255,0.12)] lg:rounded-3xl lg:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white',
      )}
    </div>
  );
}
