/** Words of the dashboard and its phone layout. */
export const dashboardStrings = {
  greeting: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' },
  summary: (guests: number, departures: number) =>
    departures === 0
      ? 'No departures today.'
      : `${guests} ${guests === 1 ? 'guest is' : 'guests are'} travelling today across ${departures} ${departures === 1 ? 'departure' : 'departures'}.`,
  revenue: 'Revenue today',
  lastWeek: (amount: string) => `vs ${amount} the same day last week`,
  change: (percent: number) =>
    `${percent > 0 ? 'Up' : percent < 0 ? 'Down' : 'No change,'} ${Math.abs(percent)}%`,
  newBookings: 'New bookings today',
  fromWebsite: (count: number) => `${count} from the website`,
  guests: 'Guests on tour today',
  departureCount: (count: number) => `${count} ${count === 1 ? 'departure' : 'departures'}`,
  refunds: 'Refunds today',
  refundCount: (count: number) => `${count} ${count === 1 ? 'refund' : 'refunds'}`,
  departures: 'Today’s departures',
  departuresTable: 'Departures by time',
  noDepartures: 'No departures today',
  columns: { time: 'Time', tour: 'Tour', guests: 'Guests', seats: 'Seats' },
  attention: 'Needs attention',
  open: (count: number) => `${count} open`,
  nothingOpen: 'Nothing needs attention.',
  attentionTitles: {
    payment_failed: 'Payment failed',
    no_pickup: 'Hotel not given',
    partner_application: 'Partner application',
  },
  openBooking: 'Open booking',
  tours: 'Tours, last 7 days',
  toursNote: 'Revenue is money collected less refunds, including 5% VAT.',
  allTours: 'All tours',
  toursTable: 'Tours in the last 7 days',
  tourColumns: {
    tour: 'Tour',
    bookings: 'Bookings',
    guests: 'Guests',
    revenue: 'Revenue',
    filled: 'Seats filled',
  },
  noTours: 'No trips in the last 7 days.',
  sources: 'Where bookings came from',
  sourcesToday: 'Bookings made today',
  sourceNames: { web: 'Website' },
} as const;
