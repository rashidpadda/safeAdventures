'use client';

import {
  formatMoney,
  HOME_SECTIONS,
  type HomeSection,
  type SiteSettings,
} from '@safeadventures/shared';
import { Copy, ImageUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminView } from './account-panels';
import { ExperiencePhoto, PHOTOS } from './experience-photo';
import { Button } from './ui/button';

type L = { en: string; ar: string };

interface AdminVariant {
  id: string;
  slug: string;
  name: L;
  kind: string;
  minPax: number;
  maxPax: number;
  capacity: number;
  slots: string[];
  prices: Record<string, number>;
}
interface AdminAddon {
  id?: string;
  slug?: string;
  name: L;
  priceMinor: number;
  perPax: boolean;
  maxQty: number;
  remove?: boolean;
}
interface AdminProduct {
  id: string;
  slug: string;
  type: string;
  categorySlug: string;
  status: string;
  order: number;
  featured: boolean;
  title: L;
  summary: L;
  description: L;
  highlights: L[];
  inclusions: L[];
  exclusions: L[];
  importantInfo: L[];
  badges: string[];
  imageKey: string;
  durationMinutes: number;
  fromPriceMinor: number;
  vehicle: { model: L; className: L; seats: number; luggage: number } | null;
  variants: AdminVariant[];
  addons: AdminAddon[];
}
interface AdminCategory {
  _id: string;
  slug: string;
  group: string;
  name: L;
  description: L;
  order: number;
  enabled?: boolean;
}

const TABS = [
  ['bookings', 'Bookings'],
  ['products', 'Products and prices'],
  ['services', 'Services'],
  ['site', 'Site and sections'],
] as const;
type Tab = (typeof TABS)[number][0];

const SECTION_LABELS: Record<HomeSection, string> = {
  stats: 'Trust figures under the hero',
  welcome: 'Service chooser when the site opens',
  desert: 'Desert safaris',
  gallery: 'Desert photo gallery',
  fleet: 'Car fleet',
  driver: 'Driver for your own car',
  places: 'Where we drive you (landmarks)',
  airport: 'Airport transfers',
  why: 'Why book with us',
  how: 'How it works',
  faq: 'Questions',
  cta: 'Book or WhatsApp banner',
  newsletter: 'Newsletter sign-up',
};
const PAX_LABELS: Record<string, string> = {
  adult: 'Adult',
  child: 'Child',
  infant: 'Infant',
  vehicle: 'Per car',
};
const BADGE_LABELS: Record<string, string> = {
  bestseller: 'Bestseller',
  top_rated: 'Top rated',
  free_cancellation: 'Free cancellation',
};

const field = 'h-10 w-full rounded-xl border border-sand-300 bg-white px-3 text-sm';
const area = 'min-h-20 w-full rounded-xl border border-sand-300 bg-white px-3 py-2 text-sm';
const aed = (minor: number) => (minor / 100).toFixed(2);
const toMinor = (value: string) => Math.round(Number(value || 0) * 100);
const lines = (list: L[], lang: 'en' | 'ar') => list.map((item) => item[lang]).join('\n');
function fromLines(en: string, ar: string): L[] {
  const left = en.split('\n');
  const right = ar.split('\n');
  return Array.from({ length: Math.max(left.length, right.length) }, (_, index) => ({
    en: (left[index] ?? '').trim(),
    ar: (right[index] ?? '').trim(),
  })).filter((item) => item.en || item.ar);
}

async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/v1${path}`, {
    method,
    credentials: 'include',
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(message || `Request failed (${response.status})`);
  }
  return data as T;
}

/** Shrink a photo in the browser before upload: long edge 1600 px, JPEG. */
async function resizeToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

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
              tab === key ? 'border-gold bg-gold text-ink' : 'border-sand-300 bg-white'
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
        {tab === 'services' ? <ServicesTab /> : null}
        {tab === 'site' ? <SiteTab /> : null}
      </div>
    </div>
  );
}

function Status({ message }: { message: { ok: boolean; text: string } | null }) {
  if (!message) return null;
  return (
    <p role="status" className={`text-sm ${message.ok ? 'text-success' : 'text-danger'}`}>
      {message.text}
    </p>
  );
}

function LocalizedInput({
  label,
  value,
  onChange,
  multiline = false,
  placeholder,
}: {
  label: string;
  value: L;
  onChange: (value: L) => void;
  multiline?: boolean;
  placeholder?: string;
}) {
  const Input = multiline ? 'textarea' : 'input';
  return (
    <fieldset className="grid gap-2 md:grid-cols-2">
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      <label className="text-xs text-ink-muted">
        English
        <Input
          className={multiline ? area : field}
          value={value.en}
          placeholder={placeholder}
          onChange={(event) => onChange({ ...value, en: event.target.value })}
        />
      </label>
      <label className="text-xs text-ink-muted">
        Arabic
        <Input
          dir="rtl"
          className={multiline ? area : field}
          value={value.ar}
          placeholder={placeholder}
          onChange={(event) => onChange({ ...value, ar: event.target.value })}
        />
      </label>
    </fieldset>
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
      <ul className="mt-4 divide-y divide-sand-300 rounded-3xl border border-sand-300 bg-white">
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

function ProductEditor({
  product,
  categories,
  onClose,
}: {
  product: AdminProduct;
  categories: AdminCategory[];
  onClose: (message?: string) => void;
}) {
  const [draft, setDraft] = useState<AdminProduct>(() => structuredClone(product));
  const [listText, setListText] = useState(() => ({
    highlights: { en: lines(product.highlights, 'en'), ar: lines(product.highlights, 'ar') },
    inclusions: { en: lines(product.inclusions, 'en'), ar: lines(product.inclusions, 'ar') },
    exclusions: { en: lines(product.exclusions, 'en'), ar: lines(product.exclusions, 'ar') },
    importantInfo: {
      en: lines(product.importantInfo, 'en'),
      ar: lines(product.importantInfo, 'ar'),
    },
  }));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof AdminProduct>(key: K, value: AdminProduct[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  function setVariant(index: number, patch: Partial<AdminVariant>) {
    setDraft((current) => ({
      ...current,
      variants: current.variants.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    }));
  }
  function setAddon(index: number, patch: Partial<AdminAddon>) {
    setDraft((current) => ({
      ...current,
      addons: current.addons.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    }));
  }

  async function upload(file: File) {
    setMessage({ ok: true, text: 'Uploading photo…' });
    try {
      const dataUrl = await resizeToDataUrl(file);
      const result = await api<{ url: string }>('/admin/assets', 'POST', {
        dataUrl,
        name: file.name,
      });
      set('imageKey', result.url);
      setMessage({ ok: true, text: 'Photo uploaded. Save to use it.' });
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    }
  }

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await api(`/admin/catalog/products/${draft.id}`, 'PATCH', {
        title: draft.title,
        summary: draft.summary,
        description: draft.description,
        slug: draft.slug,
        categorySlug: draft.categorySlug,
        status: draft.status,
        featured: draft.featured,
        order: draft.order,
        durationMinutes: draft.durationMinutes,
        badges: draft.badges,
        imageKey: draft.imageKey,
        highlights: fromLines(listText.highlights.en, listText.highlights.ar),
        inclusions: fromLines(listText.inclusions.en, listText.inclusions.ar),
        exclusions: fromLines(listText.exclusions.en, listText.exclusions.ar),
        importantInfo: fromLines(listText.importantInfo.en, listText.importantInfo.ar),
        ...(draft.vehicle ? { vehicle: draft.vehicle } : {}),
        variants: draft.variants.map((variant) => ({
          id: variant.id,
          name: variant.name,
          prices: variant.prices,
          capacity: variant.capacity,
          minPax: variant.minPax,
          maxPax: variant.maxPax,
          slots: variant.slots,
        })),
        addons: draft.addons,
      });
      onClose(`Saved “${draft.title.en}”.`);
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete “${draft.title.en}”? It disappears from the website.`)) return;
    try {
      await api(`/admin/catalog/products/${draft.id}`, 'DELETE');
      onClose(`Deleted “${draft.title.en}”.`);
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    }
  }

  const card = 'space-y-4 rounded-3xl border border-sand-300 bg-white p-5';
  return (
    <section aria-labelledby="editor-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="editor-heading" className="font-display text-4xl">
          {draft.title.en || 'Untitled'}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => onClose()}>
            Back without saving
          </Button>
          <Button variant="cta" onClick={() => void save()} disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </div>
      <Status message={message} />

      <div className={card}>
        <h2 className="font-display text-2xl">Basics</h2>
        <LocalizedInput label="Name" value={draft.title} onChange={(v) => set('title', v)} />
        <LocalizedInput
          label="Short summary (cards and search)"
          value={draft.summary}
          onChange={(v) => set('summary', v)}
          multiline
        />
        <LocalizedInput
          label="Description (product page)"
          value={draft.description}
          onChange={(v) => set('description', v)}
          multiline
        />
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-sm font-semibold">
            Status
            <select
              className={field}
              value={draft.status}
              onChange={(e) => set('status', e.target.value)}
            >
              <option value="published">Live on the website</option>
              <option value="hidden">Hidden</option>
            </select>
          </label>
          <label className="text-sm font-semibold">
            Service
            <select
              className={field}
              value={draft.categorySlug}
              onChange={(e) => set('categorySlug', e.target.value)}
            >
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name.en}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold">
            Web address
            <input
              className={field}
              value={draft.slug}
              onChange={(e) => set('slug', e.target.value.toLowerCase())}
            />
          </label>
          <label className="text-sm font-semibold">
            Display order (lower shows first)
            <input
              type="number"
              min={0}
              className={field}
              value={draft.order}
              onChange={(e) => set('order', Number(e.target.value))}
            />
          </label>
          <label className="text-sm font-semibold">
            Duration in minutes
            <input
              type="number"
              min={15}
              className={field}
              value={draft.durationMinutes}
              onChange={(e) => set('durationMinutes', Number(e.target.value))}
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={draft.featured}
              onChange={(e) => set('featured', e.target.checked)}
            />
            Show on the home page
          </label>
        </div>
        <fieldset>
          <legend className="text-sm font-semibold">Badges</legend>
          <div className="mt-2 flex flex-wrap gap-4">
            {Object.entries(BADGE_LABELS).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={draft.badges.includes(key)}
                  onChange={(e) =>
                    set(
                      'badges',
                      e.target.checked
                        ? [...draft.badges, key]
                        : draft.badges.filter((badge) => badge !== key),
                    )
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className={card}>
        <h2 className="font-display text-2xl">Photo</h2>
        <div className="flex flex-wrap items-start gap-5">
          <span className="relative block h-36 w-56 overflow-hidden rounded-2xl bg-brand-700">
            <ExperiencePhoto kind={draft.imageKey} title="" sizes="224px" />
          </span>
          <div className="grid flex-1 gap-3">
            <label className="text-sm font-semibold">
              Choose from the photo library
              <select
                className={field}
                value={PHOTOS.has(draft.imageKey) ? draft.imageKey : ''}
                onChange={(e) => e.target.value && set('imageKey', e.target.value)}
              >
                <option value="">Uploaded photo or link</option>
                {[...PHOTOS].sort().map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full border border-sand-300 px-4 py-2 text-sm font-semibold hover:bg-sand-100">
              <ImageUp className="h-4 w-4" aria-hidden />
              Upload a photo (JPEG, PNG, or WebP)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void upload(file);
                }}
              />
            </label>
            <label className="text-sm font-semibold">
              Or paste an https link
              <input
                className={field}
                value={PHOTOS.has(draft.imageKey) ? '' : draft.imageKey}
                placeholder="https://…"
                onChange={(e) => set('imageKey', e.target.value.trim())}
              />
            </label>
          </div>
        </div>
      </div>

      {draft.vehicle ? (
        <div className={card}>
          <h2 className="font-display text-2xl">Car details</h2>
          <LocalizedInput
            label="Model"
            value={draft.vehicle.model}
            onChange={(v) => set('vehicle', { ...draft.vehicle!, model: v })}
          />
          <LocalizedInput
            label="Class (used for the filter chips)"
            value={draft.vehicle.className}
            onChange={(v) => set('vehicle', { ...draft.vehicle!, className: v })}
          />
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm font-semibold">
              Seats
              <input
                type="number"
                min={1}
                className={field}
                value={draft.vehicle.seats}
                onChange={(e) =>
                  set('vehicle', { ...draft.vehicle!, seats: Number(e.target.value) })
                }
              />
            </label>
            <label className="text-sm font-semibold">
              Bags
              <input
                type="number"
                min={0}
                className={field}
                value={draft.vehicle.luggage}
                onChange={(e) =>
                  set('vehicle', { ...draft.vehicle!, luggage: Number(e.target.value) })
                }
              />
            </label>
          </div>
        </div>
      ) : null}

      <div className={card}>
        <h2 className="font-display text-2xl">Packages and prices (AED)</h2>
        {draft.variants.map((variant, index) => (
          <div key={variant.id} className="space-y-3 rounded-2xl bg-sand-100 p-4">
            <LocalizedInput
              label={`Package ${index + 1}`}
              value={variant.name}
              onChange={(v) => setVariant(index, { name: v })}
            />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(variant.prices).map(([paxType, minor]) => (
                <label key={paxType} className="text-sm font-semibold">
                  {PAX_LABELS[paxType] ?? paxType} price
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={field}
                    defaultValue={aed(minor)}
                    onChange={(e) =>
                      setVariant(index, {
                        prices: { ...variant.prices, [paxType]: toMinor(e.target.value) },
                      })
                    }
                  />
                </label>
              ))}
              <label className="text-sm font-semibold">
                Bookings per time slot
                <input
                  type="number"
                  min={1}
                  className={field}
                  value={variant.capacity}
                  onChange={(e) => setVariant(index, { capacity: Number(e.target.value) })}
                />
              </label>
              <label className="text-sm font-semibold">
                Minimum guests
                <input
                  type="number"
                  min={1}
                  className={field}
                  value={variant.minPax}
                  onChange={(e) => setVariant(index, { minPax: Number(e.target.value) })}
                />
              </label>
              <label className="text-sm font-semibold">
                Maximum guests
                <input
                  type="number"
                  min={1}
                  className={field}
                  value={variant.maxPax}
                  onChange={(e) => setVariant(index, { maxPax: Number(e.target.value) })}
                />
              </label>
            </div>
            <label className="block text-sm font-semibold">
              Start times, separated by commas (24-hour, e.g. 08:00, 15:30)
              <input
                className={field}
                defaultValue={variant.slots.join(', ')}
                onChange={(e) =>
                  setVariant(index, {
                    slots: e.target.value
                      .split(',')
                      .map((slot) => slot.trim())
                      .filter(Boolean),
                  })
                }
              />
            </label>
          </div>
        ))}
      </div>

      <div className={card}>
        <h2 className="font-display text-2xl">Extras</h2>
        {draft.addons.map((addon, index) =>
          addon.remove ? null : (
            <div key={addon.id ?? `new-${index}`} className="space-y-3 rounded-2xl bg-sand-100 p-4">
              <LocalizedInput
                label={`Extra ${index + 1}`}
                value={addon.name}
                onChange={(v) => setAddon(index, { name: v })}
              />
              <div className="grid items-end gap-3 sm:grid-cols-4">
                <label className="text-sm font-semibold">
                  Price (AED)
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={field}
                    defaultValue={aed(addon.priceMinor)}
                    onChange={(e) => setAddon(index, { priceMinor: toMinor(e.target.value) })}
                  />
                </label>
                <label className="text-sm font-semibold">
                  Most per booking
                  <input
                    type="number"
                    min={1}
                    className={field}
                    value={addon.maxQty}
                    onChange={(e) => setAddon(index, { maxQty: Number(e.target.value) })}
                  />
                </label>
                <label className="flex items-center gap-2 pb-2 text-sm">
                  <input
                    type="checkbox"
                    checked={addon.perPax}
                    onChange={(e) => setAddon(index, { perPax: e.target.checked })}
                  />
                  Charged per guest
                </label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    addon.id
                      ? setAddon(index, { remove: true })
                      : setDraft((current) => ({
                          ...current,
                          addons: current.addons.filter((_, i) => i !== index),
                        }))
                  }
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Remove
                </Button>
              </div>
            </div>
          ),
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            set('addons', [
              ...draft.addons,
              { name: { en: '', ar: '' }, priceMinor: 0, perPax: false, maxQty: 1 },
            ])
          }
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add an extra
        </Button>
      </div>

      <div className={card}>
        <h2 className="font-display text-2xl">Lists on the product page</h2>
        <p className="text-sm text-ink-muted">
          One item per line. Line 1 in English matches line 1 in Arabic.
        </p>
        {(
          [
            ['highlights', 'Highlights'],
            ['inclusions', 'Included'],
            ['exclusions', 'Not included'],
            ['importantInfo', 'Good to know'],
          ] as const
        ).map(([key, label]) => (
          <LocalizedInput
            key={key}
            label={label}
            multiline
            value={listText[key]}
            onChange={(v) => setListText((current) => ({ ...current, [key]: v }))}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" onClick={() => void remove()} className="text-danger">
          <Trash2 className="h-4 w-4" aria-hidden />
          Delete product
        </Button>
        <Button variant="cta" onClick={() => void save()} disabled={busy}>
          {busy ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </section>
  );
}

// ---------------- Services ----------------

function ServicesTab() {
  const [rows, setRows] = useState<AdminCategory[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    void api<AdminCategory[]>('/admin/catalog/categories').then(setRows);
  }, []);

  async function save(row: AdminCategory) {
    try {
      await api(`/admin/catalog/categories/${row._id}`, 'PATCH', {
        name: row.name,
        description: row.description,
        enabled: row.enabled !== false,
        order: row.order,
      });
      setMessage({ ok: true, text: `Saved “${row.name.en}”.` });
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    }
  }
  const update = (index: number, patch: Partial<AdminCategory>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <section aria-labelledby="services-heading" className="space-y-5">
      <h1 id="services-heading" className="font-display text-4xl">
        Services
      </h1>
      <p className="text-sm text-ink-muted">
        A service that is switched off disappears from the menu, the home page, listings, and
        search. Its products are kept.
      </p>
      <Status message={message} />
      {rows.map((row, index) => (
        <div key={row._id} className="space-y-4 rounded-3xl border border-sand-300 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl">{row.name.en}</h2>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={row.enabled !== false}
                onChange={(e) => update(index, { enabled: e.target.checked })}
              />
              Offered on the website
            </label>
          </div>
          <LocalizedInput
            label="Name in the menu"
            value={row.name}
            onChange={(v) => update(index, { name: v })}
          />
          <LocalizedInput
            label="Description on the listing page"
            value={row.description}
            onChange={(v) => update(index, { description: v })}
            multiline
          />
          <div className="flex flex-wrap items-end justify-between gap-3">
            <label className="text-sm font-semibold">
              Menu order
              <input
                type="number"
                min={0}
                className={field}
                value={row.order}
                onChange={(e) => update(index, { order: Number(e.target.value) })}
              />
            </label>
            <Button variant="cta" onClick={() => void save(row)}>
              Save service
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}

// ---------------- Site ----------------

function SiteTab() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    void api<SiteSettings>('/admin/site').then(setSettings);
  }, []);
  if (!settings) return null;
  const contact = settings.contact;
  const setContact = (patch: Partial<SiteSettings['contact']>) =>
    setSettings({ ...settings, contact: { ...contact, ...patch } });

  async function save() {
    try {
      setSettings(await api<SiteSettings>('/admin/site', 'PUT', settings));
      setMessage({ ok: true, text: 'Site settings saved.' });
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    }
  }

  const card = 'space-y-4 rounded-3xl border border-sand-300 bg-white p-5';
  return (
    <section aria-labelledby="site-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="site-heading" className="font-display text-4xl">
          Site and sections
        </h1>
        <Button variant="cta" onClick={() => void save()}>
          Save site settings
        </Button>
      </div>
      <Status message={message} />

      <div className={card}>
        <h2 className="font-display text-2xl">Contact details</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-sm font-semibold">
            Phone, as shown
            <input
              className={field}
              value={contact.phone}
              onChange={(e) => setContact({ phone: e.target.value })}
            />
          </label>
          <label className="text-sm font-semibold">
            WhatsApp number with country code
            <input
              className={field}
              value={contact.whatsapp}
              placeholder="971501234567"
              onChange={(e) => setContact({ whatsapp: e.target.value })}
            />
          </label>
          <label className="text-sm font-semibold">
            Email
            <input
              type="email"
              className={field}
              value={contact.email}
              onChange={(e) => setContact({ email: e.target.value })}
            />
          </label>
        </div>
        <LocalizedInput
          label="Address"
          value={contact.address}
          onChange={(v) => setContact({ address: v })}
        />
      </div>

      <div className={card}>
        <h2 className="font-display text-2xl">Announcement bar</h2>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={settings.announcement.enabled}
            onChange={(e) =>
              setSettings({
                ...settings,
                announcement: { ...settings.announcement, enabled: e.target.checked },
              })
            }
          />
          Show the announcement bar
        </label>
        <LocalizedInput
          label="Text"
          placeholder="Leave empty to use the built-in wording"
          value={settings.announcement.text}
          onChange={(v) =>
            setSettings({ ...settings, announcement: { ...settings.announcement, text: v } })
          }
        />
      </div>

      <div className={card}>
        <h2 className="font-display text-2xl">Home page hero</h2>
        <p className="text-sm text-ink-muted">Leave a field empty to use the built-in wording.</p>
        {(
          [
            ['kicker', 'Small line above the title'],
            ['title', 'Title'],
            ['body', 'Text under the title'],
          ] as const
        ).map(([key, label]) => (
          <LocalizedInput
            key={key}
            label={label}
            multiline={key === 'body'}
            value={settings.hero[key]}
            onChange={(v) => setSettings({ ...settings, hero: { ...settings.hero, [key]: v } })}
          />
        ))}
      </div>

      <div className={card}>
        <h2 className="font-display text-2xl">Home page sections</h2>
        <p className="text-sm text-ink-muted">Untick a section to hide it from the home page.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {HOME_SECTIONS.map((key) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.sections[key]}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    sections: { ...settings.sections, [key]: e.target.checked },
                  })
                }
              />
              {SECTION_LABELS[key]}
            </label>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <Button variant="cta" onClick={() => void save()}>
          Save site settings
        </Button>
      </div>
    </section>
  );
}
