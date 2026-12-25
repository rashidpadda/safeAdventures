'use client';

import { ChevronDown, ChevronRight, MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import {
  activeSectionId,
  readMinutes,
  tocEntries,
  type LongFormContent,
  type LongFormSection,
} from '@/lib/long-form';
import { useSiteSettings, WhatsAppLink } from './site-settings';
import { Button } from './ui/button';

export interface LongFormNavItem {
  href: string;
  label: string;
  current: boolean;
}

/** Distance from the top of the viewport at which a section counts as "being read". */
const SPY_OFFSET = 140;

/** The contents list. On desktop it highlights the section being read. */
function Toc({ entries, label }: { entries: ReturnType<typeof tocEntries>; label: string }) {
  const [active, setActive] = useState<string | null>(entries[0]?.id ?? null);
  useEffect(() => {
    const update = () => {
      const tops = entries.flatMap(({ id }) => {
        const el = document.getElementById(id);
        return el ? [{ id, top: el.getBoundingClientRect().top }] : [];
      });
      setActive(activeSectionId(tops, SPY_OFFSET));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [entries]);
  return (
    <nav aria-label={label}>
      <ol className="grid gap-0.5 border-s border-line">
        {entries.map(({ id, title, n }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={active === id ? 'location' : undefined}
              className={cn(
                '-ms-px flex min-h-11 items-center border-s-2 ps-4 text-sm leading-snug transition-colors',
                active === id
                  ? 'border-terracotta font-bold text-ink'
                  : 'border-transparent text-ink-muted hover:text-ink',
              )}
            >
              {n}. {title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function SectionBlock({ section, n }: { section: LongFormSection; n: number | null }) {
  return (
    <section id={section.id} className="scroll-mt-28">
      {section.title ? (
        <h2 className="text-2xl font-extrabold leading-tight text-ink lg:text-[28px]">
          {n}. {section.title}
        </h2>
      ) : null}
      <div
        className={cn(
          'max-w-[75ch] space-y-4 text-base leading-[1.75] text-ink',
          section.title && 'mt-4',
        )}
      >
        {section.paragraphs.map((text, i) => (
          <p key={i}>{text}</p>
        ))}
        {section.bullets?.length ? (
          <ul className="list-disc space-y-2 ps-6 marker:text-terracotta">
            {section.bullets.map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ul>
        ) : null}
      </div>
      {section.table ? (
        <div className="mt-5 max-w-full overflow-x-auto rounded-2xl ring-1 ring-line">
          <table className="w-full min-w-[480px] text-start text-[15px]">
            <thead className="bg-stone text-[13px] font-bold uppercase tracking-wide text-ink-muted rtl:tracking-normal">
              <tr>
                {section.table.head.map((cell, i) => (
                  <th key={i} scope="col" className="px-4 py-3 text-start">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {section.table.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className="px-4 py-3 align-top">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

/**
 * Long text page (legal, privacy, terms). Desktop: sibling nav and help card (start), content with
 * the "In short" callout (centre), sticky "On this page" list (end). Phones: sibling nav on top,
 * the callout, a collapsible "Jump to a section" list, then the sections.
 */
export function LongForm({
  content,
  crumbs,
  siblings,
  navTitle,
  updated,
}: {
  content: LongFormContent;
  crumbs: { label: string; href?: string }[];
  siblings: LongFormNavItem[];
  navTitle: string;
  /** Already formatted, e.g. "1 December 2026"; null hides the line (no real date known). */
  updated: string | null;
}) {
  const t = useTranslations('longForm');
  const { contact } = useSiteSettings();
  const entries = tocEntries(content);
  const numbered = new Map(entries.map((entry) => [entry.id, entry.n]));
  const hasWhatsApp = contact.whatsapp.trim() !== '';
  const phone = contact.phone.trim();
  return (
    <>
      <section className="border-b border-line bg-peach/60">
        <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-6 sm:px-10 lg:pb-12 lg:pt-10">
          <nav aria-label={t('breadcrumb')}>
            <ol className="flex flex-wrap items-center gap-x-2 text-[12.5px] font-medium text-ink-muted lg:text-[13px]">
              {crumbs.map((crumb, i) => (
                <li key={i} className="flex items-center gap-2">
                  {i > 0 ? <span aria-hidden>/</span> : null}
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="inline-flex min-h-11 min-w-11 items-center hover:underline"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current="page" className="text-ink">
                      {crumb.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
          <h1 className="mt-3 text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[52px]">
            {content.title}
          </h1>
          <p className="mt-3.5 flex flex-wrap gap-x-4 text-sm text-ink-muted">
            {updated ? (
              <>
                <span>{t('updated', { date: updated })}</span>
                <span aria-hidden>·</span>
              </>
            ) : null}
            <span>{t('minRead', { minutes: readMinutes(content) })}</span>
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)] gap-8 px-5 pb-20 pt-8 sm:px-10 lg:grid-cols-[240px_minmax(0,1fr)_220px] lg:gap-14 lg:pt-12">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <p className="hidden px-3.5 pb-2.5 text-xs font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal lg:block">
            {navTitle}
          </p>
          <nav aria-label={navTitle}>
            <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 py-0.5 pb-1 sm:-mx-10 sm:px-10 lg:mx-0 lg:grid lg:gap-0.5 lg:overflow-visible lg:px-0 lg:py-0">
              {siblings.map((item) => (
                <li key={item.href} className="shrink-0">
                  <Link
                    href={item.href}
                    aria-current={item.current ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 items-center justify-between gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap ring-1 lg:rounded-xl lg:ring-0',
                      item.current
                        ? 'bg-ink text-surface ring-ink'
                        : 'bg-surface text-ink ring-line-strong hover:bg-stone',
                    )}
                  >
                    {item.label}
                    <ChevronRight
                      className="hidden h-4 w-4 shrink-0 rtl:-scale-x-100 lg:block"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {hasWhatsApp ? (
            <div className="mt-6 hidden rounded-2xl bg-surface p-5 shadow-card ring-1 ring-line lg:block">
              <p className="text-base font-extrabold text-ink">{t('helpTitle')}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{t('helpText')}</p>
              {phone ? (
                <p className="mt-2 text-sm font-semibold text-ink" dir="ltr">
                  <span className="block text-start">{phone}</span>
                </p>
              ) : null}
              <Button asChild variant="whatsapp" className="mt-4 h-12 w-full">
                <WhatsAppLink>
                  <MessageCircle className="h-5 w-5" aria-hidden />
                  {t('helpCta')}
                </WhatsAppLink>
              </Button>
            </div>
          ) : null}
        </aside>

        <article className="min-w-0 space-y-10 lg:space-y-12">
          {content.inShort?.length ? (
            <div className="max-w-[75ch] rounded-3xl bg-peach p-6">
              <h2 className="text-sm font-extrabold uppercase tracking-[0.08em] text-terracotta-deep rtl:tracking-normal">
                {t('inShort')}
              </h2>
              <ul className="mt-3 list-disc space-y-2 ps-5 text-[15px] leading-relaxed text-ink marker:text-terracotta">
                {content.inShort.map((text, i) => (
                  <li key={i}>{text}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {entries.length > 1 ? (
            <details className="group rounded-2xl bg-surface ring-1 ring-line lg:hidden">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[15px] font-bold text-ink [&::-webkit-details-marker]:hidden">
                {t('jump')}
                <ChevronDown
                  className="h-5 w-5 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <ol className="grid gap-0.5 px-2 pb-2">
                {entries.map(({ id, title, n }) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      className="flex min-h-11 items-center rounded-xl px-3 text-[15px] text-ink hover:bg-stone"
                    >
                      {n}. {title}
                    </a>
                  </li>
                ))}
              </ol>
            </details>
          ) : null}

          {content.sections.map((section) => (
            <SectionBlock key={section.id} section={section} n={numbered.get(section.id) ?? null} />
          ))}
        </article>

        {entries.length > 1 ? (
          <aside className="hidden lg:sticky lg:top-28 lg:block lg:self-start">
            <p className="pb-3 text-xs font-bold uppercase tracking-[0.08em] text-ink-muted rtl:tracking-normal">
              {t('onThisPage')}
            </p>
            <Toc entries={entries} label={t('onThisPage')} />
          </aside>
        ) : null}
      </div>
    </>
  );
}
