'use client';

/** Loading, filtering and duplicating of the product list, moved unchanged from the old console. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../admin-kit';
import type { AdminCategory, AdminProduct } from '../catalog-types';

export function useProductList() {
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

  async function closeEditor(text?: string) {
    setEditing(null);
    if (text) setMessage({ ok: true, text });
    await load();
  }

  return {
    categories,
    shown,
    filter,
    setFilter,
    query,
    setQuery,
    editing,
    edit: setEditing,
    closeEditor,
    duplicate,
    message,
  };
}
