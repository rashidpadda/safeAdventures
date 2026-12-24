'use client';

/** State and saving of the product editor, moved unchanged from the old console. */
import { useState } from 'react';
import { api, resizeToDataUrl } from '../../../admin-kit';
import type { AdminAddon, AdminProduct, AdminVariant } from '../../catalog-types';
import type { UpdateProduct } from './editor-card';
import { toLines } from './list-text';
import type { ListText } from './lists-card';
import { toProductPatch } from './product-patch';

const listTextOf = (product: AdminProduct): ListText => {
  const both = (list: AdminProduct['highlights']) => ({
    en: toLines(list, 'en'),
    ar: toLines(list, 'ar'),
  });
  return {
    highlights: both(product.highlights),
    inclusions: both(product.inclusions),
    exclusions: both(product.exclusions),
    importantInfo: both(product.importantInfo),
  };
};

export function useProductEditor(product: AdminProduct, onClose: (message?: string) => void) {
  const [draft, setDraft] = useState<AdminProduct>(() => structuredClone(product));
  const [listText, setListText] = useState(() => listTextOf(product));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isBusy, setBusy] = useState(false);
  const set: UpdateProduct = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const fail = (error: unknown) => setMessage({ ok: false, text: (error as Error).message });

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
      fail(error);
    }
  }

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await api(`/admin/catalog/products/${draft.id}`, 'PATCH', toProductPatch(draft, listText));
      onClose(`Saved “${draft.title.en}”.`);
    } catch (error) {
      fail(error);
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
      fail(error);
    }
  }

  return {
    draft,
    set,
    setVariant,
    setAddon,
    listText,
    setList: (key: keyof ListText, value: ListText[keyof ListText]) =>
      setListText((current) => ({ ...current, [key]: value })),
    message,
    isBusy,
    upload,
    save,
    remove,
  };
}
