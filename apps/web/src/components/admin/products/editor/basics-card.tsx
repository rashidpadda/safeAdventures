'use client';

import { field, LocalizedInput } from '../../../admin-kit';
import type { AdminCategory } from '../../catalog-types';
import { EditorCard, type ProductCardProps } from './editor-card';

const BADGE_LABELS: Record<string, string> = {
  bestseller: 'Bestseller',
  top_rated: 'Top rated',
  free_cancellation: 'Free cancellation',
};

export function BasicsCard({
  draft,
  set,
  categories,
}: ProductCardProps & { categories: AdminCategory[] }) {
  return (
    <EditorCard title="Basics">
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
    </EditorCard>
  );
}
