/** Which desktop arrangement a gallery with `count` photos uses. Pure, so it is unit tested. */
export type GalleryLayout = 'single' | 'pair' | 'full';

/** 1 photo: one large image. 2: a large image and one beside it. 3 or more: large plus two stacked. */
export function galleryLayout(count: number): GalleryLayout {
  if (count >= 3) return 'full';
  if (count === 2) return 'pair';
  return 'single';
}

/** Next lightbox index after moving `delta` steps, wrapping at both ends. */
export function stepIndex(index: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return (((index + delta) % count) + count) % count;
}

/**
 * Arrow key to a step. The visual right arrow means "next" in left-to-right pages and "previous"
 * in right-to-left pages. Other keys return 0 (no move).
 */
export function arrowDelta(key: string, rtl: boolean): -1 | 0 | 1 {
  if (key === 'ArrowRight') return rtl ? -1 : 1;
  if (key === 'ArrowLeft') return rtl ? 1 : -1;
  return 0;
}
