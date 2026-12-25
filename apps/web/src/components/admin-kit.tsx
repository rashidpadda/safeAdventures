'use client';

import { useState } from 'react';
import { photoSrc } from '@/lib/media';
import { PHOTOS } from './experience-photo';
import { authFetch } from '@/lib/session';

/** Shared pieces of the admin console. */

export type L = { en: string; ar: string };

export const field = 'h-10 w-full rounded-xl border border-sand-300 bg-surface px-3 text-sm';
export const area =
  'min-h-20 w-full rounded-xl border border-sand-300 bg-surface px-3 py-2 text-sm';
export const emptyL = (): L => ({ en: '', ar: '' });

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  // authFetch renews an expired access cookie once and repeats the request.
  const response = await authFetch(`/v1${path}`, {
    method,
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
export async function resizeToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function Status({ message }: { message: { ok: boolean; text: string } | null }) {
  if (!message) return null;
  return (
    <p role="status" className={`text-sm ${message.ok ? 'text-success' : 'text-danger'}`}>
      {message.text}
    </p>
  );
}

export function LocalizedInput({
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

/**
 * Photo chooser: pick a library photo, upload one, or paste an https link.
 * Empty value means "use the built-in photo" when `allowEmpty` is set.
 */
export function PhotoField({
  label,
  value,
  onChange,
  allowEmpty = false,
  fallback,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  allowEmpty?: boolean;
  /** Built-in photo shown when the value is empty. */
  fallback?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const shown = value || fallback || '';
  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const dataUrl = await resizeToDataUrl(file);
      const result = await api<{ url: string }>('/admin/assets', 'POST', {
        dataUrl,
        name: file.name,
      });
      onChange(result.url);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex items-start gap-3">
      <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-sand-100">
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoSrc(shown)} alt="" className="h-full w-full object-cover" />
        ) : null}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <span className="block text-xs font-semibold">{label}</span>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label={`${label}: library photo`}
            className="h-9 rounded-lg border border-sand-300 bg-surface px-2 text-xs"
            value={PHOTOS.has(value) ? value : ''}
            onChange={(event) => onChange(event.target.value)}
          >
            <option value="">{allowEmpty ? 'Built-in photo' : 'Library photo…'}</option>
            {[...PHOTOS].sort().map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
          <label className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-sand-300 bg-surface px-3 text-xs font-semibold hover:border-gold">
            {busy ? 'Uploading…' : 'Upload'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => void upload(event.target.files?.[0])}
            />
          </label>
          {allowEmpty && value ? (
            <button
              type="button"
              className="h-9 rounded-lg px-2 text-xs text-ink-muted underline"
              onClick={() => onChange('')}
            >
              Reset
            </button>
          ) : null}
        </div>
        <input
          aria-label={`${label}: link`}
          className="h-9 w-full rounded-lg border border-sand-300 bg-surface px-2 text-xs"
          placeholder="or paste https://… / uploaded photo"
          value={PHOTOS.has(value) ? '' : value}
          onChange={(event) => onChange(event.target.value.trim())}
        />
        {error ? <p className="text-xs text-danger">{error}</p> : null}
      </div>
    </div>
  );
}
