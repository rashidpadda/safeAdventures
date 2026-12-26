/** Words used by the admin kit itself. Module screens keep theirs in their own strings.ts. */
/** Said by every screen that refunds, after the API answers `refund_reconciled`. */
export const refundConfirmedText = (amount?: string) =>
  amount
    ? `An earlier refund of ${amount} has just been confirmed. Nothing new was sent.`
    : 'An earlier refund has just been confirmed. Nothing new was sent.';

export const kitStrings = {
  state: {
    loading: 'Loading…',
    emptyTitle: 'Nothing here yet',
    errorTitle: 'This could not be loaded',
    errorBody: 'Check your connection and try again.',
    retry: 'Try again',
    noPermissionTitle: 'No access',
    noPermissionBody: 'Your role does not include this. Ask an owner if you need it.',
    unavailableTitle: 'Not available yet',
    unavailableBody: 'This part of the admin is still being built.',
  },
  pager: {
    label: 'Pages',
    previous: 'Previous page',
    next: 'Next page',
    page: (number: number) => `Page ${number}`,
    range: (first: number, last: number, total: number) =>
      `Showing ${first} to ${last} of ${total.toLocaleString('en')}`,
  },
  stale: {
    body: 'This could not be refreshed, so it may be out of date.',
    action: 'Refresh',
  },
  dialog: { close: 'Close' },
  csv: {
    export: 'Export CSV',
    exporting: 'Preparing…',
    tooLarge: 'Too many rows to export at once. Narrow the filters and try again.',
    failed: 'The export could not be made. Try again.',
    done: (isSample: boolean) =>
      isSample ? 'The file was made from sample data.' : 'The file was downloaded.',
  },
  leave: 'You have unsaved changes. Leave and lose them?',
  openSignIn: 'Open the sign-in page',
  /** A change refused because the record was saved by someone else first. */
  versionConflict: 'Someone else changed this just now, so your change was not made. Try again.',
  actionErrors: {
    signedOut: 'Your session ended. Sign in in a new tab, then try again.',
    forbidden: 'Your role does not allow this.',
    notFound: 'This record no longer exists. Reload the page.',
    refused: 'This was refused. Nothing was changed.',
    unknown:
      'We could not confirm that this happened. Reload the page and check before trying again.',
  },
  sample: {
    title: 'Sample data',
    body: 'Changes here are not saved and do not touch real records.',
  },
} as const;
