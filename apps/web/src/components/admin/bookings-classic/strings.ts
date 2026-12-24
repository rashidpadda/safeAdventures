/** Words added to the old bookings view; the rest still comes from `messages/*.json`. */
export const bookingsClassicStrings = {
  refund: (amount: string) => `Refund: ${amount}`,
  refused: 'This booking was not cancelled. Reload the page to see its current state.',
  unknown:
    'We could not confirm the cancellation. Reload the page and check this booking before trying again.',
} as const;
