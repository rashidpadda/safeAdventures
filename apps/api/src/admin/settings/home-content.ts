/** Home page photos, videos, lists and numbers, and the wording overrides. */
import { HOME_VIDEO_SLOTS, type HomeContent } from '@safeadventures/shared';
import { adventuresOf, customAdventuresOf, galleryOf, packagesOf } from './home-cards';
import { listOf } from './home-lists';
import { blankLoc, fail, int, loc, str, type Body, type Localized } from './input-fields';

function videosOf(value: unknown): HomeContent['videos'] {
  const videos = (value ?? {}) as Body;
  return Object.fromEntries(
    HOME_VIDEO_SLOTS.map((slot) => {
      const video = str(videos[slot], 500);
      if (video && !/^[a-z0-9-]+$/.test(video) && !/^https:\/\/\S+$/.test(video))
        fail('Video must be a library video name or an https link to an MP4');
      return [slot, video];
    }),
  ) as HomeContent['videos'];
}

function statsOf(value: unknown): HomeContent['stats'] {
  return listOf(value, 'Stats', 6).map((item) => ({
    value: (() => {
      if (
        typeof item.value !== 'number' ||
        !Number.isFinite(item.value) ||
        item.value < 0 ||
        item.value > 10_000_000
      )
        fail('Stat value must be a number from 0 to 10,000,000');
      return item.value;
    })(),
    decimals: int(item.decimals ?? 0, 'Stat decimals', 0, 2),
    suffix: str(item.suffix, 4),
    label: loc(blankLoc(item.label), 'Stat label', 60, true),
  }));
}

const faqOf = (value: unknown): HomeContent['faq'] =>
  listOf(value, 'Questions', 30).map((item) => ({
    q: loc(blankLoc(item.q), 'Question', 200, true),
    a: loc(blankLoc(item.a), 'Answer', 1500, true),
  }));

/** Unknown keys are dropped. */
export function homeContent(value: unknown): HomeContent {
  const raw = (value ?? {}) as Body;
  return {
    videos: videosOf(raw.videos),
    stats: statsOf(raw.stats),
    adventures: adventuresOf(raw.adventures),
    customAdventures: customAdventuresOf(raw.customAdventures),
    packages: packagesOf(raw.packages),
    gallery: galleryOf(raw.gallery),
    faq: faqOf(raw.faq),
  };
}

/** Wording overrides keyed by message path. Empty entries are dropped. */
export function textOverrides(value: unknown): Record<string, Localized> {
  const entries = Object.entries((value ?? {}) as Body);
  if (entries.length > 3000) fail('Too many text changes');
  const out: Record<string, Localized> = {};
  for (const [key, item] of entries) {
    if (!/^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+){1,8}$/.test(key))
      fail(`Unknown text key "${key.slice(0, 60)}"`);
    const text = loc(item, key, 3000);
    if (text.en || text.ar) out[key] = text;
  }
  return out;
}
