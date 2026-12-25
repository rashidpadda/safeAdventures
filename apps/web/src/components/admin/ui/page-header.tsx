import type { ReactNode } from 'react';

/**
 * Top of every admin screen: group name, the page's only `h1`, a summary line and its actions.
 * `isSection`: it heads a pane inside a screen that already has its `h1`.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  badges,
  actions,
  isSection = false,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  /** Status pills, beside the title. */
  badges?: ReactNode;
  actions?: ReactNode;
  isSection?: boolean;
}) {
  const Heading = isSection ? 'h2' : 'h1';
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-terracotta-deep">
            {eyebrow}
          </p>
        ) : null}
        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          <Heading className="text-[28px] font-extrabold leading-tight tracking-tight text-ink sm:text-[34px]">
            {title}
          </Heading>
          {badges}
        </div>
        {description ? <p className="mt-1 text-[13.5px] text-ink-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}
