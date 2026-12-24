/** Words used by the admin kit itself. Module screens keep theirs in their own strings.ts. */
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
  dialog: { close: 'Close' },
  sample: {
    title: 'Sample data',
    body: 'These records are invented. Nothing you do here changes a real booking.',
  },
} as const;
