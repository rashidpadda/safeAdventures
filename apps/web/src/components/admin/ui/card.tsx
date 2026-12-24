import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * White panel of the admin boards. With a `title` it becomes a named section with an `h2`,
 * an optional description and an action on the end side.
 */
export function Card({
  title,
  description,
  action,
  className,
  children,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const headingId = useId();
  const Container = title ? 'section' : 'div';
  return (
    <Container
      aria-labelledby={title ? headingId : undefined}
      className={cn('min-w-0 rounded-[18px] bg-surface p-4 shadow-card sm:p-6', className)}
    >
      {title ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id={headingId} className="text-[19px] font-extrabold tracking-tight text-ink">
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 text-[13.5px] text-ink-muted">{description}</p>
            ) : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </Container>
  );
}
