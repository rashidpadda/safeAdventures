'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

export interface ProductTab {
  /** Id of the section the tab jumps to. */
  id: string;
  label: string;
}

/**
 * Sticky in-page tabs under the site header. The active tab follows the section on screen
 * (IntersectionObserver) and a click scrolls to the section (the page's scroll-padding and the
 * section's scroll margin keep the heading clear of the sticky bars). One row that scrolls inside
 * itself on phones. The list is passed in because desktop and phone show different tabs.
 */
export function ProductTabs({ tabs, label }: { tabs: readonly ProductTab[]; label: string }) {
  const [active, setActive] = useState(tabs[0]?.id ?? '');

  useEffect(() => {
    const sections = tabs
      .map((tab) => document.getElementById(tab.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!sections.length) return;
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
          else visible.delete(entry.target.id);
        }
        // The section nearest the top of the viewport wins.
        const first = [...visible.entries()].sort((a, b) => a[1] - b[1])[0];
        if (first) setActive(first[0]);
      },
      { rootMargin: '-140px 0px -55% 0px' },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [tabs]);

  return (
    <nav
      aria-label={label}
      className="sticky top-[var(--header-h)] z-30 -mx-5 border-b border-line bg-background px-5 sm:-mx-10 sm:px-10 lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0"
    >
      <ul className="no-scrollbar flex gap-2.5 overflow-x-auto py-3 lg:flex-wrap lg:overflow-visible">
        {tabs.map((tab) => {
          const on = tab.id === active;
          return (
            <li key={tab.id} className="shrink-0">
              <a
                href={`#${tab.id}`}
                aria-current={on ? 'true' : undefined}
                onClick={() => setActive(tab.id)}
                className={cn(
                  'inline-flex min-h-11 items-center rounded-full px-[18px] text-sm font-bold transition-colors',
                  on
                    ? 'bg-ink text-white'
                    : 'bg-surface text-ink shadow-[0_0_0_1.5px_var(--line)] hover:bg-stone',
                )}
              >
                {tab.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
