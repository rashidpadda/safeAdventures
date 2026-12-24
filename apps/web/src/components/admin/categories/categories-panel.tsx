'use client';

/** The "Services" screen, moved unchanged from the old console; restyled in its Phase 2 task. */
import { useEffect, useState } from 'react';
import { api, field, LocalizedInput, Status } from '../../admin-kit';
import { Button } from '../../ui/button';
import type { AdminCategory } from '../catalog-types';

export function CategoriesPanel() {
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
        <div key={row._id} className="space-y-4 rounded-3xl border border-sand-300 bg-surface p-5">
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
