/** Words of one tour's screen. */
export const tourDetailStrings = {
  back: 'Tours and pricing',
  hide: 'Hide tour',
  show: 'Show tour',
  copy: 'Copy tour',
  delete: 'Delete tour',
  deleteTitle: (name: string) => `Delete ${name}?`,
  deleteBody:
    'It leaves the website and this list. Bookings already made for it are kept. This cannot be undone here.',
  keep: 'Keep it',
  confirmDelete: 'Delete',
  glance: 'At a glance',
  details: 'Details',
  duration: 'Duration in minutes',
  featured: 'Feature this tour on the website',
  saveFirst: 'Save or discard your changes first.',
  facts: { from: 'Price', service: 'Service', packages: 'Packages', duration: 'Duration' },
  fromPrice: (price: string) => `From ${price}`,
  minutes: (count: number) => `${count} minutes`,
  notFoundTitle: 'Tour not found',
  notFoundBody: 'It may have been deleted. Choose another from the list.',
} as const;
