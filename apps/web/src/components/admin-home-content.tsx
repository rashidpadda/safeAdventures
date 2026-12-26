'use client';

import {
  ADVENTURE_GROUPS,
  GALLERY_CATEGORIES,
  HOME_VIDEO_SLOTS,
  type AdventureOverride,
  type CustomAdventure,
  type HomeContent,
  type HomeVideoSlot,
  type PackageOverride,
  type SiteSettings,
} from '@safeadventures/shared';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import ar from '../../messages/ar.json';
import en from '../../messages/en.json';
import { ADVENTURES, FAQ_COUNT, GALLERY, HERO_STATS, PACKAGES } from '@/content/desert';
import { LIBRARY_VIDEOS } from '@/lib/media';
import { api, emptyL, LocalizedInput, PhotoField, Status, type L } from './admin-kit';
import { Button } from './ui/button';
import { websiteOnly } from '@/lib/website-only';

type Dict = { [key: string]: string | Dict };
const read = (dict: unknown, path: string): string => {
  const value = path
    .split('.')
    .reduce<unknown>((node, key) => (node as Dict | undefined)?.[key], dict);
  return typeof value === 'string' ? value : '';
};
/** Built-in wording in both languages, to pre-fill lists and show as hints. */
const builtIn = (path: string): L => ({ en: read(en, path), ar: read(ar, path) });

const VIDEO_LABELS: Record<HomeVideoSlot, [string, string]> = {
  hero: ['Hero background video', 'hero-dune-bashing'],
  trailer: ['Trailer (hero button and video reel)', 'trailer'],
  cta: ['Booking banner background', 'camels-sunset'],
};
const GROUP_LABELS: Record<(typeof ADVENTURE_GROUPS)[number], string> = {
  extreme: 'Extreme',
  classic: 'Classic',
  cultural: 'Cultural',
  sky: 'Sky',
  night: 'Night',
};
const card = 'space-y-4 rounded-3xl border border-sand-300 bg-surface p-5';
const small = 'h-9 rounded-lg border border-sand-300 bg-surface px-2 text-sm';

function move<T>(list: T[], index: number, step: number): T[] {
  const next = [...list];
  const target = index + step;
  if (target < 0 || target >= next.length) return list;
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

function ListControls({
  index,
  length,
  onMove,
  onRemove,
}: {
  index: number;
  length: number;
  onMove: (step: number) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex gap-1">
      <button
        type="button"
        aria-label="Move up"
        disabled={index === 0}
        onClick={() => onMove(-1)}
        className="grid h-8 w-8 place-items-center rounded-lg border border-sand-300 disabled:opacity-30"
      >
        <ArrowUp className="h-4 w-4" aria-hidden />
      </button>
      <button
        type="button"
        aria-label="Move down"
        disabled={index === length - 1}
        onClick={() => onMove(1)}
        className="grid h-8 w-8 place-items-center rounded-lg border border-sand-300 disabled:opacity-30"
      >
        <ArrowDown className="h-4 w-4" aria-hidden />
      </button>
      <button
        type="button"
        aria-label="Remove"
        onClick={onRemove}
        className="grid h-8 w-8 place-items-center rounded-lg border border-sand-300 text-danger"
      >
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

function ProductSelect({
  value,
  onChange,
  products,
  emptyLabel,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  products: { slug: string; title: string }[];
  emptyLabel: string;
  label: string;
}) {
  return (
    <select
      aria-label={label}
      className={`${small} w-full`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{emptyLabel}</option>
      {products.map((product) => (
        <option key={product.slug} value={product.slug}>
          {product.title}
        </option>
      ))}
    </select>
  );
}

const noAdventureChange: AdventureOverride = {
  hidden: false,
  image: '',
  thrill: null,
  productSlug: '',
};
const noPackageChange: PackageOverride = {
  hidden: false,
  image: '',
  productSlug: '',
  popular: null,
};

/** Admin tab for the photos, videos, lists and figures on the home page. */
export function HomeContentTab() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [products, setProducts] = useState<{ slug: string; title: string }[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    void api<SiteSettings>('/admin/site').then(setSettings);
    void api<{ slug: string; title: L }[]>('/admin/catalog/products').then((rows) =>
      setProducts(
        rows
          .map((row) => ({ slug: row.slug, title: row.title.en }))
          .sort((a, b) => a.title.localeCompare(b.title)),
      ),
    );
  }, []);
  if (!settings) return null;
  const home = settings.home;
  const setHome = (patch: Partial<HomeContent>) =>
    setSettings({ ...settings, home: { ...home, ...patch } });

  async function save() {
    if (!settings) return;
    try {
      setSettings(await api<SiteSettings>('/admin/site', 'PUT', websiteOnly(settings)));
      setMessage({ ok: true, text: 'Home page content saved.' });
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    }
  }

  const adventure = (key: string) => home.adventures[key] ?? noAdventureChange;
  const setAdventure = (key: string, patch: Partial<AdventureOverride>) =>
    setHome({ adventures: { ...home.adventures, [key]: { ...adventure(key), ...patch } } });
  const pkg = (key: string) => home.packages[key] ?? noPackageChange;
  const setPackage = (key: string, patch: Partial<PackageOverride>) =>
    setHome({ packages: { ...home.packages, [key]: { ...pkg(key), ...patch } } });
  const setExtra = (index: number, patch: Partial<CustomAdventure>) =>
    setHome({
      customAdventures: home.customAdventures.map((item, i) =>
        i === index ? { ...item, ...patch } : item,
      ),
    });

  return (
    <section aria-labelledby="home-content-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="home-content-heading" className="font-display text-4xl">
          Home page content
        </h1>
        <Button variant="cta" onClick={() => void save()}>
          Save home page
        </Button>
      </div>
      <p className="text-sm text-ink-muted">
        Photos, videos, cards, figures and questions on the home page. Anything left on “built-in”
        keeps the original. Wording of headings and buttons is in the <strong>Website text</strong>{' '}
        screen.
      </p>
      <Status message={message} />

      {/* Videos */}
      <div className={card}>
        <h2 className="font-display text-2xl">Videos</h2>
        <p className="text-sm text-ink-muted">
          Choose a video that ships with the site, or paste an https link to an MP4 file (keep it
          short and under about 10 MB so it loads fast).
        </p>
        {HOME_VIDEO_SLOTS.map((slot) => {
          const value = home.videos[slot];
          const library = (LIBRARY_VIDEOS as readonly string[]).includes(value);
          return (
            <div
              key={slot}
              className="grid gap-2 md:grid-cols-[16rem_minmax(0,1fr)_minmax(0,1fr)] md:items-center"
            >
              <span className="text-sm font-semibold">{VIDEO_LABELS[slot][0]}</span>
              <select
                aria-label={`${VIDEO_LABELS[slot][0]}: library video`}
                className={small}
                value={library ? value : ''}
                onChange={(e) => setHome({ videos: { ...home.videos, [slot]: e.target.value } })}
              >
                <option value="">Built-in ({VIDEO_LABELS[slot][1]})</option>
                {LIBRARY_VIDEOS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <input
                aria-label={`${VIDEO_LABELS[slot][0]}: link`}
                className={small}
                placeholder="or https://…/video.mp4"
                value={library ? '' : value}
                onChange={(e) =>
                  setHome({ videos: { ...home.videos, [slot]: e.target.value.trim() } })
                }
              />
            </div>
          );
        })}
      </div>

      {/* Figures */}
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Figures under the hero</h2>
          {home.stats.length ? (
            <Button variant="outline" onClick={() => setHome({ stats: [] })}>
              Reset to built-in
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() =>
                setHome({
                  stats: HERO_STATS.map((stat) => ({
                    value: stat.value,
                    decimals: stat.decimals,
                    suffix: stat.suffix,
                    label: builtIn(`landing.hero.stats.${stat.key}`),
                  })),
                })
              }
            >
              Edit the figures
            </Button>
          )}
        </div>
        <p className="text-sm text-ink-muted">
          Only show figures you can prove. Built-in: 50,000+ adventurers, 15+ activities, 4.9★
          rating, 10+ years.
        </p>
        {home.stats.map((stat, index) => (
          <div key={index} className="space-y-2 rounded-2xl border border-sand-300 p-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs font-semibold">
                Number
                <input
                  type="number"
                  min={0}
                  step="any"
                  className={`${small} block w-32`}
                  value={stat.value}
                  onChange={(e) =>
                    setHome({
                      stats: home.stats.map((s, i) =>
                        i === index ? { ...s, value: Number(e.target.value) } : s,
                      ),
                    })
                  }
                />
              </label>
              <label className="text-xs font-semibold">
                Decimals
                <select
                  className={`${small} block`}
                  value={stat.decimals}
                  onChange={(e) =>
                    setHome({
                      stats: home.stats.map((s, i) =>
                        i === index ? { ...s, decimals: Number(e.target.value) } : s,
                      ),
                    })
                  }
                >
                  {[0, 1, 2].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold">
                After the number
                <input
                  className={`${small} block w-20`}
                  maxLength={4}
                  value={stat.suffix}
                  placeholder="+ or ★"
                  onChange={(e) =>
                    setHome({
                      stats: home.stats.map((s, i) =>
                        i === index ? { ...s, suffix: e.target.value } : s,
                      ),
                    })
                  }
                />
              </label>
              <div className="ms-auto">
                <ListControls
                  index={index}
                  length={home.stats.length}
                  onMove={(step) => setHome({ stats: move(home.stats, index, step) })}
                  onRemove={() => setHome({ stats: home.stats.filter((_, i) => i !== index) })}
                />
              </div>
            </div>
            <LocalizedInput
              label="Label"
              value={stat.label}
              onChange={(label) =>
                setHome({
                  stats: home.stats.map((s, i) => (i === index ? { ...s, label } : s)),
                })
              }
            />
          </div>
        ))}
        {home.stats.length && home.stats.length < 6 ? (
          <Button
            variant="outline"
            onClick={() =>
              setHome({
                stats: [...home.stats, { value: 0, decimals: 0, suffix: '', label: emptyL() }],
              })
            }
          >
            <Plus className="me-1 h-4 w-4" aria-hidden /> Add a figure
          </Button>
        ) : null}
      </div>

      {/* Adventures */}
      <div className={card}>
        <h2 className="font-display text-2xl">Adventure cards (“Choose your thrill”)</h2>
        <p className="text-sm text-ink-muted">
          Hide a card, change its photo or thrill level, or point its Book button at another
          product. Names and descriptions are in the Website text screen.
        </p>
        <div className="divide-y divide-sand-300">
          {ADVENTURES.map((item) => {
            const change = adventure(item.key);
            return (
              <div
                key={item.key}
                className={`grid gap-3 py-3 lg:grid-cols-[1.3fr_1.6fr_1fr] ${change.hidden ? 'opacity-60' : ''}`}
              >
                <div className="space-y-1">
                  <p className="font-semibold">
                    {read(en, `landing.adventures.items.${item.key}.name`)}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {GROUP_LABELS[item.group]}
                    {item.booking.kind === 'request' ? ' · price on request' : ''}
                    {item.booking.kind === 'included' ? ` · included in ${item.booking.pkg}` : ''}
                  </p>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={change.hidden}
                      onChange={(e) => setAdventure(item.key, { hidden: e.target.checked })}
                    />
                    Hide this card
                  </label>
                </div>
                <PhotoField
                  label="Photo"
                  allowEmpty
                  fallback={item.image}
                  value={change.image}
                  onChange={(image) => setAdventure(item.key, { image })}
                />
                <div className="space-y-2">
                  <label className="block text-xs font-semibold">
                    Thrill flames
                    <select
                      className={`${small} block w-full`}
                      value={change.thrill ?? ''}
                      onChange={(e) =>
                        setAdventure(item.key, {
                          thrill: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                    >
                      <option value="">Built-in ({item.thrill})</option>
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n === 0 ? '0 (relaxed)' : n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-semibold">
                    Book button opens
                    <ProductSelect
                      label="Book button opens"
                      products={products}
                      value={change.productSlug}
                      emptyLabel="Built-in link"
                      onChange={(productSlug) => setAdventure(item.key, { productSlug })}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        <h3 className="pt-2 font-display text-xl">Extra adventures</h3>
        <p className="text-sm text-ink-muted">
          Cards you add yourself appear after the built-in ones, under the tab you pick. Without a
          product they show “Price on request” and a WhatsApp button.
        </p>
        {home.customAdventures.map((item, index) => (
          <div key={index} className="space-y-3 rounded-2xl border border-sand-300 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs font-semibold">
                Tab
                <select
                  className={`${small} block`}
                  value={item.group}
                  onChange={(e) =>
                    setExtra(index, { group: e.target.value as CustomAdventure['group'] })
                  }
                >
                  {ADVENTURE_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {GROUP_LABELS[group]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold">
                Thrill flames
                <select
                  className={`${small} block`}
                  value={item.thrill}
                  onChange={(e) => setExtra(index, { thrill: Number(e.target.value) })}
                >
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input
                  type="checkbox"
                  checked={item.family}
                  onChange={(e) => setExtra(index, { family: e.target.checked })}
                />
                Also under “Family”
              </label>
              <label className="min-w-56 flex-1 text-xs font-semibold">
                Book button opens
                <ProductSelect
                  label="Book button opens"
                  products={products}
                  value={item.productSlug}
                  emptyLabel="No product: price on request"
                  onChange={(productSlug) => setExtra(index, { productSlug })}
                />
              </label>
              <ListControls
                index={index}
                length={home.customAdventures.length}
                onMove={(step) =>
                  setHome({ customAdventures: move(home.customAdventures, index, step) })
                }
                onRemove={() =>
                  setHome({
                    customAdventures: home.customAdventures.filter((_, i) => i !== index),
                  })
                }
              />
            </div>
            <PhotoField
              label="Photo"
              value={item.image}
              onChange={(image) => setExtra(index, { image })}
            />
            <LocalizedInput
              label="Name"
              value={item.name}
              onChange={(name) => setExtra(index, { name })}
            />
            <LocalizedInput
              label="Short description"
              multiline
              value={item.desc}
              onChange={(desc) => setExtra(index, { desc })}
            />
            <LocalizedInput
              label="Duration (optional)"
              placeholder="e.g. 1 hr"
              value={item.duration}
              onChange={(duration) => setExtra(index, { duration })}
            />
          </div>
        ))}
        <Button
          variant="outline"
          onClick={() =>
            setHome({
              customAdventures: [
                ...home.customAdventures,
                {
                  id: `extra-${Date.now().toString(36)}`,
                  name: emptyL(),
                  desc: emptyL(),
                  duration: emptyL(),
                  image: 'desert-footprints',
                  group: 'extreme',
                  family: false,
                  thrill: 3,
                  productSlug: '',
                },
              ],
            })
          }
        >
          <Plus className="me-1 h-4 w-4" aria-hidden /> Add an adventure
        </Button>
      </div>

      {/* Packages */}
      <div className={card}>
        <h2 className="font-display text-2xl">Safari packages</h2>
        <p className="text-sm text-ink-muted">
          Prices come from the linked product. Names, times and “what’s included” lines are in the
          Website text screen.
        </p>
        <div className="divide-y divide-sand-300">
          {PACKAGES.map((item) => {
            const change = pkg(item.key);
            return (
              <div
                key={item.key}
                className={`grid gap-3 py-3 lg:grid-cols-[1.2fr_1.6fr_1.2fr] ${change.hidden ? 'opacity-60' : ''}`}
              >
                <div className="space-y-1">
                  <p className="font-semibold">
                    {read(en, `landing.packages.items.${item.key}.name`)}
                  </p>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={change.hidden}
                      onChange={(e) => setPackage(item.key, { hidden: e.target.checked })}
                    />
                    Hide this package
                  </label>
                  <label className="block text-xs font-semibold">
                    “Most popular” badge
                    <select
                      className={`${small} block`}
                      value={change.popular === null ? '' : String(change.popular)}
                      onChange={(e) =>
                        setPackage(item.key, {
                          popular: e.target.value === '' ? null : e.target.value === 'true',
                        })
                      }
                    >
                      <option value="">Built-in ({item.popular ? 'shown' : 'not shown'})</option>
                      <option value="true">Show</option>
                      <option value="false">Don’t show</option>
                    </select>
                  </label>
                </div>
                <PhotoField
                  label="Photo"
                  allowEmpty
                  fallback={item.image}
                  value={change.image}
                  onChange={(image) => setPackage(item.key, { image })}
                />
                <label className="block text-xs font-semibold">
                  Product (price and Book Now)
                  <ProductSelect
                    label="Package product"
                    products={products}
                    value={change.productSlug}
                    emptyLabel={`Built-in (${item.slug})`}
                    onChange={(productSlug) => setPackage(item.key, { productSlug })}
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* Gallery */}
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Photo gallery</h2>
          {home.gallery.length ? (
            <Button variant="outline" onClick={() => setHome({ gallery: [] })}>
              Reset to built-in
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() =>
                setHome({
                  gallery: GALLERY.map((item) => ({
                    image: item.image,
                    category: item.category,
                    tall: item.tall ?? false,
                    alt: builtIn(`landing.gallery.alt.${item.image}`),
                  })),
                })
              }
            >
              Edit the gallery
            </Button>
          )}
        </div>
        <p className="text-sm text-ink-muted">
          Guest photos go under “Guests”, only with the guests’ permission. The description is read
          out by screen readers and shown on hover.
        </p>
        {home.gallery.map((item, index) => {
          const update = (patch: Partial<HomeContent['gallery'][number]>) =>
            setHome({
              gallery: home.gallery.map((g, i) => (i === index ? { ...g, ...patch } : g)),
            });
          return (
            <div key={index} className="space-y-3 rounded-2xl border border-sand-300 p-3">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-72 flex-1">
                  <PhotoField
                    label="Photo"
                    value={item.image}
                    onChange={(image) => update({ image })}
                  />
                </div>
                <label className="text-xs font-semibold">
                  Tab
                  <select
                    className={`${small} block`}
                    value={item.category}
                    onChange={(e) =>
                      update({
                        category: e.target.value as HomeContent['gallery'][number]['category'],
                      })
                    }
                  >
                    {GALLERY_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 pt-5 text-sm">
                  <input
                    type="checkbox"
                    checked={item.tall}
                    onChange={(e) => update({ tall: e.target.checked })}
                  />
                  Tall
                </label>
                <ListControls
                  index={index}
                  length={home.gallery.length}
                  onMove={(step) => setHome({ gallery: move(home.gallery, index, step) })}
                  onRemove={() => setHome({ gallery: home.gallery.filter((_, i) => i !== index) })}
                />
              </div>
              <LocalizedInput
                label="Description"
                value={item.alt}
                onChange={(alt) => update({ alt })}
              />
            </div>
          );
        })}
        {home.gallery.length ? (
          <Button
            variant="outline"
            onClick={() =>
              setHome({
                gallery: [
                  ...home.gallery,
                  { image: 'desert-footprints', category: 'adventure', tall: false, alt: emptyL() },
                ],
              })
            }
          >
            <Plus className="me-1 h-4 w-4" aria-hidden /> Add a photo
          </Button>
        ) : null}
      </div>

      {/* FAQ */}
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Questions (FAQ)</h2>
          {home.faq.length ? (
            <Button variant="outline" onClick={() => setHome({ faq: [] })}>
              Reset to built-in
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() =>
                setHome({
                  faq: Array.from({ length: FAQ_COUNT }, (_, i) => ({
                    q: builtIn(`landing.faq.items.${i}.q`),
                    a: builtIn(`landing.faq.items.${i}.a`),
                  })),
                })
              }
            >
              Edit the questions
            </Button>
          )}
        </div>
        {home.faq.map((item, index) => {
          const update = (patch: Partial<HomeContent['faq'][number]>) =>
            setHome({ faq: home.faq.map((f, i) => (i === index ? { ...f, ...patch } : f)) });
          return (
            <div key={index} className="space-y-3 rounded-2xl border border-sand-300 p-3">
              <div className="flex justify-between gap-3">
                <span className="text-sm font-semibold">Question {index + 1}</span>
                <ListControls
                  index={index}
                  length={home.faq.length}
                  onMove={(step) => setHome({ faq: move(home.faq, index, step) })}
                  onRemove={() => setHome({ faq: home.faq.filter((_, i) => i !== index) })}
                />
              </div>
              <LocalizedInput label="Question" value={item.q} onChange={(q) => update({ q })} />
              <LocalizedInput
                label="Answer"
                multiline
                value={item.a}
                onChange={(a) => update({ a })}
              />
            </div>
          );
        })}
        {home.faq.length ? (
          <Button
            variant="outline"
            onClick={() => setHome({ faq: [...home.faq, { q: emptyL(), a: emptyL() }] })}
          >
            <Plus className="me-1 h-4 w-4" aria-hidden /> Add a question
          </Button>
        ) : null}
      </div>

      <div className="flex justify-end">
        <Button variant="cta" onClick={() => void save()}>
          Save home page
        </Button>
      </div>
    </section>
  );
}
