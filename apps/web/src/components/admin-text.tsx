'use client';

import { isSafeMessage, messagePlaceholders, type SiteSettings } from '@safeadventures/shared';
import { useEffect, useMemo, useState } from 'react';
import ar from '../../messages/ar.json';
import en from '../../messages/en.json';
import { flattenMessages } from '@/lib/text-overrides';
import { api, area, field, Status, type L } from './admin-kit';
import { Button } from './ui/button';
import { websiteOnly } from '@/lib/website-only';

type Dict = Parameters<typeof flattenMessages>[0];

/** Every built-in text on the website, in both languages. */
const ENTRIES = (() => {
  const arabic = new Map(flattenMessages(ar as Dict));
  return flattenMessages(en as Dict).map(([key, english]) => ({
    key,
    en: english,
    ar: arabic.get(key) ?? '',
  }));
})();

/** Readable names for the top-level parts of the site. */
const AREAS: Record<string, string> = {
  landing: 'Home page',
  meta: 'Search engines',
  announcement: 'Announcement bar',
  topbar: 'Top bar',
  nav: 'Menu',
  footer: 'Footer',
  skip: 'Accessibility',
  groups: 'Service names',
  card: 'Adventure cards',
  listing: 'Adventure list page',
  product: 'Adventure page',
  booking: 'Booking box',
  cart: 'Cart',
  checkout: 'Checkout',
  order: 'Order and voucher',
  auth: 'Sign in',
  account: 'Account',
  admin: 'Bookings admin',
  blog: 'Journal',
  why: 'Why us page',
  contact: 'Contact page',
  trade: 'Trade partners page',
  events: 'Events',
  legal: 'Legal pages',
  consent: 'Cookie notice',
  forms: 'Form messages',
  notFound: 'Page not found',
};
const areaOf = (key: string) => key.split('.')[0]!;
const sectionOf = (key: string) => key.split('.').slice(0, 2).join('.');
const PAGE = 60;

/** Admin tab: change any wording on the website, in English and Arabic. */
export function WebsiteTextTab() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('landing.hero');
  const [editedOnly, setEditedOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => {
    void api<SiteSettings>('/admin/site').then(setSettings);
  }, []);

  const sections = useMemo(() => [...new Set(ENTRIES.map((e) => sectionOf(e.key)))], []);
  const text = settings?.text ?? {};
  const needle = query.trim().toLowerCase();
  const shown = ENTRIES.filter((entry) => {
    if (editedOnly && !text[entry.key]) return false;
    if (needle) {
      const edited = text[entry.key];
      return [entry.key, entry.en, entry.ar, edited?.en ?? '', edited?.ar ?? '']
        .join('\n')
        .toLowerCase()
        .includes(needle);
    }
    return editedOnly || sectionOf(entry.key) === section;
  });

  // Edited wording that would break a placeholder such as {count}.
  const problems = ENTRIES.flatMap((entry) => {
    const edited = text[entry.key];
    if (!edited) return [];
    return (['en', 'ar'] as const)
      .filter((lang) => edited[lang].trim() && !isSafeMessage(entry[lang], edited[lang]))
      .map((lang) => `${entry.key} (${lang === 'en' ? 'English' : 'Arabic'})`);
  });

  if (!settings) return null;
  const setText = (key: string, value: L) => {
    const next = { ...settings.text };
    if (value.en || value.ar) next[key] = value;
    else delete next[key];
    setSettings({ ...settings, text: next });
  };

  async function save() {
    if (!settings) return;
    if (problems.length) {
      setMessage({
        ok: false,
        text: `Fix these first: keep the {placeholders} and matching braces in ${problems.join(', ')}.`,
      });
      return;
    }
    try {
      setSettings(await api<SiteSettings>('/admin/site', 'PUT', websiteOnly(settings)));
      setMessage({ ok: true, text: 'Website text saved.' });
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    }
  }

  const editedCount = Object.keys(text).length;
  return (
    <section aria-labelledby="text-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="text-heading" className="font-display text-4xl">
          Website text
        </h1>
        <Button variant="cta" onClick={() => void save()}>
          Save text
        </Button>
      </div>
      <p className="text-sm text-ink-muted">
        Change any heading, button or sentence on the website. Leave a box empty to keep the
        built-in wording, shown in grey. Words in braces such as <code>{'{count}'}</code> are filled
        in by the website, so keep them exactly as they are. {editedCount} text
        {editedCount === 1 ? '' : 's'} changed.
      </p>
      <Status message={message} />

      <div className="sticky top-16 z-10 flex flex-wrap items-end gap-3 rounded-2xl border border-sand-300 bg-surface p-3 shadow-sm">
        <label className="min-w-64 flex-1 text-xs font-semibold">
          Search all text
          <input
            type="search"
            className={field}
            placeholder="e.g. Choose your thrill"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
          />
        </label>
        <label className="text-xs font-semibold">
          Part of the site
          <select
            className={`${field} w-72`}
            value={section}
            disabled={Boolean(needle) || editedOnly}
            onChange={(e) => {
              setSection(e.target.value);
              setLimit(PAGE);
            }}
          >
            {sections.map((key) => {
              const [top, sub] = key.split('.');
              return (
                <option key={key} value={key}>
                  {AREAS[top!] ?? top} · {sub}
                </option>
              );
            })}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input
            type="checkbox"
            checked={editedOnly}
            onChange={(e) => setEditedOnly(e.target.checked)}
          />
          Only changed text
        </label>
      </div>

      <p className="text-xs text-ink-muted">
        {shown.length} text{shown.length === 1 ? '' : 's'}
      </p>
      <ul className="space-y-3">
        {shown.slice(0, limit).map((entry) => {
          const value = text[entry.key] ?? { en: '', ar: '' };
          const long = entry.en.length > 80;
          const Input = long ? 'textarea' : 'input';
          const placeholders = messagePlaceholders(entry.en);
          const bad = (lang: 'en' | 'ar') =>
            value[lang].trim() !== '' && !isSafeMessage(entry[lang], value[lang]);
          return (
            <li key={entry.key} className="rounded-2xl border border-sand-300 bg-surface p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <code className="text-xs text-ink-muted">
                  {AREAS[areaOf(entry.key)] ?? areaOf(entry.key)} ·{' '}
                  {entry.key.split('.').slice(1).join(' › ')}
                </code>
                {text[entry.key] ? (
                  <button
                    type="button"
                    className="text-xs font-semibold text-gold-dark underline"
                    onClick={() => setText(entry.key, { en: '', ar: '' })}
                  >
                    Reset to built-in
                  </button>
                ) : null}
              </div>
              {placeholders.length ? (
                <p className="mt-1 text-xs text-ink-muted">
                  Keep: {placeholders.map((name) => `{${name}}`).join(' ')}
                </p>
              ) : null}
              <div className="mt-2 grid gap-2 md:grid-cols-2">
                {(['en', 'ar'] as const).map((lang) => (
                  <label key={lang} className="text-xs text-ink-muted">
                    {lang === 'en' ? 'English' : 'Arabic'}
                    <Input
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      className={`${long ? area : field} ${bad(lang) ? 'border-danger' : ''} placeholder:text-ink-muted/60`}
                      placeholder={entry[lang]}
                      value={value[lang]}
                      aria-invalid={bad(lang) || undefined}
                      onChange={(e) => setText(entry.key, { ...value, [lang]: e.target.value })}
                    />
                    {bad(lang) ? (
                      <span className="mt-1 block text-danger">
                        Keep the same {'{placeholders}'} and matching braces as the original.
                      </span>
                    ) : null}
                  </label>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length > limit ? (
        <Button variant="outline" onClick={() => setLimit(limit + PAGE)}>
          Show more ({shown.length - limit} left)
        </Button>
      ) : null}
    </section>
  );
}
