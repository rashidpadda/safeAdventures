/** Words added to the old bookings view; the rest still comes from `messages/*.json`. */
export const bookingsClassicStrings = {
  confirmTitle: (reference: string) => `Cancel booking ${reference}?`,
  confirmBody: (amount: string) =>
    `Any payment taken for this booking is refunded in full (${amount}). A pay-on-arrival booking has taken no money, so nothing is refunded. This cannot be undone.`,
  cancelOnly: 'Cancel',
  confirmBodyUnpaid:
    'Nothing has been paid for this booking, so nothing is refunded. This cannot be undone.',
  noNewRefund: 'No new refund was made.',
  keep: 'Keep booking',
  confirm: 'Yes, cancel booking',
  refund: (amount: string) => `Refund: ${amount}`,
  refused: 'This booking was not cancelled. Reload the page to see its current state.',
  unknown:
    'We could not confirm the cancellation. Reload the page and check this booking before trying again.',
} as const;
