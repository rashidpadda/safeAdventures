'use client';

import { Search, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { text } from '@/lib/locale';

interface Hit {
  slug: string;
  title: { en: string; ar: string };
  categorySlug: string;
}

/** Debounced product search (`GET /v1/search`). Same behaviour as the old header search. */
function useSearch(query: string) {
  const [hits, setHits] = useState<Hit[]>([]);
  useEffect(() => {
    if (query.trim().length < 2) {
      setHits([]);
      return;
    }
    const handle = setTimeout(() => {
      void fetch(`/v1/search?q=${encodeURIComponent(query)}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => setHits(data?.products ?? []))
        .catch(() => setHits([]));
    }, 200);
    return () => clearTimeout(handle);
  }, [query]);
  return hits;
}

function Results({
  hits,
  onPick,
  className,
}: {
  hits: Hit[];
  onPick: () => void;
  className?: string;
}) {
  const locale = useLocale();
  if (!hits.length) return null;
  return (
    <ul
      className={cn(
        'rounded-2xl border border-line bg-surface p-2 text-ink shadow-card',
        className,
      )}
    >
      {hits.map((hit) => (
        <li key={hit.slug}>
          <Link
            className="flex min-h-11 items-center rounded-xl px-3 py-2 text-base hover:bg-stone"
            href={`/${hit.categorySlug}/${hit.slug}`}
            onClick={onPick}
          >
            {text(hit.title, locale)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * `popover`: an icon button (desktop header) that opens a floating field.
 * `inline`: the field and its results list, used inside the mobile drawer.
 */
export function SiteHeaderSearch({
  variant,
  onNavigate,
}: {
  variant: 'popover' | 'inline';
  onNavigate?: () => void;
}) {
  const t = useTranslations('nav');
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const hits = useSearch(query);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onDown = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  const done = () => {
    setQuery('');
    setOpen(false);
    onNavigate?.();
  };

  const field = (
    <div className="relative">
      <label className="sr-only" htmlFor={id}>
        {t('search')}
      </label>
      <Search
        className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted"
        aria-hidden
      />
      <input
        ref={input}
        id={id}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t('search')}
        autoComplete="off"
        className="h-12 w-full rounded-xl border border-line bg-surface ps-11 pe-3 text-base text-ink placeholder:text-ink-muted focus:border-ink focus:outline-none"
      />
    </div>
  );

  if (variant === 'inline') {
    return (
      <div>
        {field}
        <Results hits={hits} onPick={done} className="mt-2" />
      </div>
    );
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={t('search')}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink transition-colors hover:bg-stone"
      >
        {open ? <X className="h-5 w-5" aria-hidden /> : <Search className="h-5 w-5" aria-hidden />}
      </button>
      {open ? (
        <div className="absolute end-0 top-full z-50 mt-2 w-80 rounded-2xl border border-line bg-surface p-3 shadow-card">
          {field}
          <Results hits={hits} onPick={done} className="mt-2 border-0 p-0 shadow-none" />
        </div>
      ) : null}
    </div>
  );
}
