/** Canonical palette (jet black, charcoal, royal gold, champagne). The website uses the same values in apps/web/src/app/globals.css; emails and the PDF voucher keep a light page for mail apps. */
export const brandHex = {
  charcoal: '#1A1A1A',
  night: '#0A0A0A',
  gold: '#D4AF37',
  // Gold dark enough for text on white (AA).
  goldDark: '#8A6D1A',
  champagne: '#F3E5AB',
  goldTint: '#FAF5E4',
  sand: '#FAF8F2',
  dune: '#F3EDDC',
  sandstone: '#E6D9B0',
  ink: '#0A0A0A',
  slate: '#5C5648',
  success: '#1E7A52',
  warning: '#B97A06',
  danger: '#B3261E',
  white: '#FFFFFF',
  // Sunset orange: Book Now buttons and key calls to action only.
  sunset: '#FF6B1A',
  navy: '#0A0A0A',
  ember: '#9C7A1E',
} as const;
