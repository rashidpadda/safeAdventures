/** Words of the Tours and pricing screens. */
export const toursStrings = {
  eyebrow: 'Catalogue',
  title: 'Tours and pricing',
  groupsLabel: 'Tour groups',
  service: 'Filter by service',
  allServices: 'All services',
  groups: { safaris: 'Safaris', experiences: 'Experiences' },
  liveSummary: (safaris: number, experiences: number) =>
    `${safaris} ${safaris === 1 ? 'safari' : 'safaris'} and ${experiences} ${
      experiences === 1 ? 'experience' : 'experiences'
    } live · prices include 5% VAT`,
  fromPrice: (price: string, packages: number) =>
    `From ${price} · ${packages} ${packages === 1 ? 'package' : 'packages'}`,
  noPackages: 'No packages yet',
  status: { published: 'Live', hidden: 'Hidden' },
  noTours: 'No tours yet',
  noneInGroup: 'No tours in this group.',
} as const;
