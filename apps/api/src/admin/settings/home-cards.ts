/** The adventure, package and gallery cards of the home page. */
import { ADVENTURE_GROUPS, GALLERY_CATEGORIES, type HomeContent } from '@safeadventures/shared';
import { listOf, recordOf, thrillOf } from './home-lists';
import { blankLoc, fail, loc, optionalImage, slugOrEmpty, str, type Body } from './input-fields';

export function adventuresOf(value: unknown): HomeContent['adventures'] {
  return Object.fromEntries(
    recordOf(value, 'Adventures').map(([key, item]) => [
      key,
      {
        hidden: item.hidden === true,
        image: optionalImage(item.image),
        thrill:
          item.thrill === null || item.thrill === undefined
            ? null
            : thrillOf(item.thrill, 'Thrill'),
        productSlug: slugOrEmpty(item.productSlug, 'Book link'),
      },
    ]),
  );
}

function customAdventure(item: Body, index: number): HomeContent['customAdventures'][number] {
  const group = str(item.group, 20);
  if (!(ADVENTURE_GROUPS as readonly string[]).includes(group))
    fail('Pick a group for the adventure');
  const image = optionalImage(item.image);
  if (!image) fail('Each extra adventure needs a photo');
  const id = str(item.id, 40);
  return {
    id: /^[a-z0-9-]{1,40}$/.test(id) ? id : `extra-${index + 1}`,
    name: loc(blankLoc(item.name), 'Adventure name', 120, true),
    desc: loc(blankLoc(item.desc), 'Adventure description', 400),
    duration: loc(blankLoc(item.duration), 'Adventure duration', 40),
    image,
    group: group as HomeContent['customAdventures'][number]['group'],
    family: item.family === true,
    thrill: thrillOf(item.thrill ?? 0, 'Thrill'),
    productSlug: slugOrEmpty(item.productSlug, 'Book link'),
  };
}

export const customAdventuresOf = (value: unknown) =>
  listOf(value, 'Extra adventures', 40).map(customAdventure);

export function packagesOf(value: unknown): HomeContent['packages'] {
  return Object.fromEntries(
    recordOf(value, 'Packages').map(([key, item]) => [
      key,
      {
        hidden: item.hidden === true,
        image: optionalImage(item.image),
        productSlug: slugOrEmpty(item.productSlug, 'Package product'),
        popular: typeof item.popular === 'boolean' ? item.popular : null,
      },
    ]),
  );
}

export function galleryOf(value: unknown): HomeContent['gallery'] {
  return listOf(value, 'Gallery', 60).map((item) => {
    const category = str(item.category, 20);
    if (!(GALLERY_CATEGORIES as readonly string[]).includes(category))
      fail('Pick a gallery category');
    const image = optionalImage(item.image);
    if (!image) fail('Each gallery entry needs a photo');
    return {
      image,
      category: category as HomeContent['gallery'][number]['category'],
      tall: item.tall === true,
      alt: loc(blankLoc(item.alt), 'Photo description', 160, true),
    };
  });
}
