/**
 * `POST /v1/admin/assets` takes one photo (`content.write` or `catalog.write` staff). The limits
 * are the API's; screens check them before sending.
 */
export const IMAGE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const IMAGE_UPLOAD_MAX_BYTES = 3 * 1024 * 1024;

/** `upload_unavailable`: this data source cannot store files (sample data). */
export const UPLOAD_REFUSALS = ['upload_unavailable'] as const;
export type UploadRefusal = (typeof UPLOAD_REFUSALS)[number];

export function uploadProblemOf(file: { type: string; size: number }): 'type' | 'size' | null {
  if (!(IMAGE_UPLOAD_TYPES as readonly string[]).includes(file.type)) return 'type';
  return file.size > IMAGE_UPLOAD_MAX_BYTES ? 'size' : null;
}
