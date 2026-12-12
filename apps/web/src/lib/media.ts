/** Library photo key, admin upload (/v1/assets/…) or https link → image URL. */
export function photoSrc(key: string): string {
  return key.startsWith('/v1/assets/') || key.startsWith('https://') ? key : `/images/${key}.jpg`;
}

/** Library video name (public/videos) or https link to an MP4 → video and poster URLs. */
export function videoSrc(name: string): { src: string; poster?: string } {
  if (name.startsWith('https://')) return { src: name };
  return { src: `/videos/${name}.mp4`, poster: `/videos/${name}.jpg` };
}

/** Videos that ship with the site, for the admin picker. */
export const LIBRARY_VIDEOS = [
  'hero-dune-bashing',
  'trailer',
  'aerial-dunes',
  'dune-drone',
  'buggies',
  'quad-bikes',
  'camels-sunset',
  'camp-lanterns',
  'starry-night',
] as const;
