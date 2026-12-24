'use client';

import { formatMoney } from '@safeadventures/shared';
import { Copy, Pencil } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AdminCategory, AdminProduct } from './admin/catalog-types';
import { CategoriesPanel } from './admin/categories/categories-panel';
import { SiteSettingsForm } from './admin/settings/site-settings-form';
import { ProductEditor } from './admin/products/editor/product-editor';
import { AdminView } from './account-panels';
import { ExperiencePhoto } from './experience-photo';
import { Button } from './ui/button';
import { api, field, Status } from './admin-kit';
import { HomeContentTab } from './admin-home-content';
import { JournalTab } from './admin-journal';
import { WebsiteTextTab } from './admin-text';

const TABS = [
  ['bookings', 'Bookings'],
  ['products', 'Products and prices'],
  ['services', 'Services'],
  ['home', 'Home page content'],
  ['text', 'Website text'],
  ['journal', 'Journal'],
  ['site', 'Site and sections'],
] as const;
type Tab = (typeof TABS)[number][0];

export function AdminConsole() {
  const [tab, setTab] = useState<Tab>('bookings');
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    void fetch('/v1/admin/summary', { credentials: 'include' }).then((response) =>
      setAllowed(response.ok),
    );
  }, []);

  if (allowed === null) return null;
  if (!allowed) return <AdminView />;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10" dir="ltr" lang="en">
      <div role="tablist" aria-label="Admin" className="flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-full border px-4 py-2 text-sm font-medium ${
              tab === key ? 'border-gold bg-gold text-jet' : 'border-sand-300 bg-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-ink-muted">
        Saved changes show on the website within about 30 seconds.
      </p>
      <div className="mt-6">
        {tab === 'bookings' ? <AdminView /> : null}
        {tab === 'products' ? <ProductsTab /> : null}
        {tab === 'services' ? <CategoriesPanel /> : null}
        {tab === 'home' ? <HomeContentTab /> : null}
        {tab === 'text' ? <WebsiteTextTab /> : null}
        {tab === 'journal' ? <JournalTab /> : null}
        {tab === 'site' ? <SiteSettingsForm /> : null}
      </div>
    </div>
  );
}

// ---------------- Products ----------------

function ProductsTab() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [filter, setFilter] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const [rows, cats] = await Promise.all([
      api<AdminProduct[]>('/admin/catalog/products'),
      api<AdminCategory[]>('/admin/catalog/categories'),
    ]);
    setProducts(rows);
    setCategories(cats);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const shown = useMemo(
    () =>
      products.filter(
        (row) =>
          (!filter || row.categorySlug === filter) &&
          (!query || row.title.en.toLowerCase().includes(query.toLowerCase())),
      ),
    [products, filter, query],
  );

  async function duplicate(row: AdminProduct) {
    try {
      const copy = await api<AdminProduct>(`/admin/catalog/products/${row.id}/duplicate`, 'POST');
      await load();
      setEditing(copy);
      setMessage({ ok: true, text: 'Copy created. It stays hidden until you publish it.' });
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    }
  }

  if (editing)
    return (
      <ProductEditor
        product={editing}
        categories={categories}
        onClose={async (text) => {
          setEditing(null);
          if (text) setMessage({ ok: true, text });
          await load();
        }}
      />
    );

  return (
    <section aria-labelledby="products-heading">
      <h1 id="products-heading" className="font-display text-4xl">
        Products and prices
      </h1>
      <p className="mt-1 text-sm text-ink-muted">
        To add a new car, safari, or transfer, duplicate a similar one and edit the copy.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <label className="text-sm">
          <span className="sr-only">Service</span>
          <select className={field} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All services</option>
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name.en}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="sr-only">Search</span>
          <input
            className={field}
            placeholder="Search by name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="mt-3">
        <Status message={message} />
      </div>
      <ul className="mt-4 divide-y divide-sand-300 rounded-3xl border border-sand-300 bg-surface">
        {shown.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center gap-4 p-3">
            <span className="relative block h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-brand-700">
              <ExperiencePhoto kind={row.imageKey} title="" sizes="80px" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{row.title.en}</span>
              <span className="text-xs text-ink-muted">
                {categories.find((c) => c.slug === row.categorySlug)?.name.en ?? row.categorySlug} ·
                from {formatMoney(row.fromPriceMinor, 'AED', 'en')} · order {row.order}
              </span>
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                row.status === 'published'
                  ? 'bg-success/10 text-success'
                  : 'bg-sand-100 text-ink-muted'
              }`}
            >
              {row.status === 'published' ? 'Live' : 'Hidden'}
            </span>
            <Button size="sm" variant="outline" onClick={() => setEditing(row)}>
              <Pencil className="h-4 w-4" aria-hidden />
              Edit
            </Button>
            <Button size="sm" variant="outline" onClick={() => void duplicate(row)}>
              <Copy className="h-4 w-4" aria-hidden />
              Duplicate
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
