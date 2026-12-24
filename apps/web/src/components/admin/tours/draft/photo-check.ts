/**
 * Whether the browser can show a photo, checked before it is saved. Library photos ship with the
 * site; uploads and links are loaded here, by this browser. The server never fetches a pasted link.
 */
const TIMEOUT_MS = 10_000;

export function canShowPhoto(imageKey: string): Promise<boolean> {
  if (!imageKey.startsWith('https://') && !imageKey.startsWith('/v1/assets/')) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const image = new window.Image();
    const timer = window.setTimeout(() => resolve(false), TIMEOUT_MS);
    const answer = (isShown: boolean) => {
      window.clearTimeout(timer);
      resolve(isShown);
    };
    image.onload = () => answer(true);
    image.onerror = () => answer(false);
    image.src = imageKey;
  });
}
