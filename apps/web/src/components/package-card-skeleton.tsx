import { cn } from '@/lib/cn';

/**
 * Loading placeholder with the same box as the stacked `PackageCard`, so the grid does not jump
 * when results arrive. Decorative: hidden from assistive tech.
 */
export function PackageCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      data-skeleton="package-card"
      className={cn(
        'flex h-full animate-pulse flex-col overflow-hidden rounded-2xl bg-surface shadow-card',
        className,
      )}
    >
      <div className="h-[200px] w-full bg-stone sm:h-[216px]" />
      <div className="flex flex-1 flex-col px-[22px] pb-[22px] pt-5">
        <div className="h-3.5 w-1/2 rounded-full bg-stone" />
        <div className="mt-3 h-5 w-3/4 rounded-full bg-stone" />
        <div className="mt-2.5 h-3.5 w-1/3 rounded-full bg-stone" />
        <div className="mb-5 mt-4 grid gap-2.5 border-t border-line pt-4">
          <div className="h-3.5 w-2/3 rounded-full bg-stone" />
          <div className="h-3.5 w-1/2 rounded-full bg-stone" />
          <div className="h-3.5 w-3/5 rounded-full bg-stone" />
        </div>
        <div className="mt-auto flex items-end justify-between gap-3">
          <div className="grid gap-2">
            <div className="h-3 w-10 rounded-full bg-stone" />
            <div className="h-6 w-24 rounded-full bg-stone" />
          </div>
          <div className="h-11 w-36 rounded-[14px] bg-stone" />
        </div>
      </div>
    </div>
  );
}
