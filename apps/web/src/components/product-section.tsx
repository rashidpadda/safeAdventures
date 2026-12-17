import { cn } from '@/lib/cn';

/**
 * A product page section with an anchor id and an H2. The scroll margin keeps the heading clear of
 * the sticky site header and the sticky tab row when a tab jumps here.
 */
export function ProductSection({
  id,
  title,
  children,
  className,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn('scroll-mt-32 pt-12 lg:pt-14', className)}
    >
      <h2
        id={`${id}-title`}
        className="text-[26px] font-extrabold leading-[1.15] tracking-[-0.025em] text-ink [text-wrap:balance] lg:text-4xl"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}
