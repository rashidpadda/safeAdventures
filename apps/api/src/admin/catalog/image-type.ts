/** What a photo is, read from its first bytes: the sender's word for it is not enough. */
import type { IMAGE_UPLOAD_TYPES } from '@safeadventures/shared';

type ImageType = (typeof IMAGE_UPLOAD_TYPES)[number];

const startsWith = (data: Buffer, bytes: number[], at = 0) =>
  bytes.every((byte, index) => data[at + index] === byte);

export function imageTypeOf(data: Buffer): ImageType | null {
  if (startsWith(data, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  const isRiff = data.toString('latin1', 0, 4) === 'RIFF';
  return isRiff && data.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : null;
}
