'use client';

import { ImageUp } from 'lucide-react';
import { field } from '../../../admin-kit';
import { ExperiencePhoto, PHOTOS } from '../../../experience-photo';
import { EditorCard, type ProductCardProps } from './editor-card';

export function PhotoCard({
  draft,
  set,
  onUpload,
}: ProductCardProps & { onUpload: (file: File) => Promise<void> }) {
  return (
    <EditorCard title="Photo">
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
                if (file) void onUpload(file);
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
    </EditorCard>
  );
}
