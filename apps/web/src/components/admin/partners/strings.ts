/** Words of the partners screen. A decision is recorded only, so none of them promises anything. */
export const partnerStrings = {
  eyebrow: 'People',
  title: 'Partners',
  description: 'Applications from hotels and travel agents.',
  list: 'Applications',
  heading: (waiting: number) => `Applications, ${waiting} waiting`,
  discard: 'Discard the note you typed?',
  none: 'No applications yet.',
  statuses: {
    pending: 'Waiting',
    info_requested: 'Details asked',
    approved: 'Approved',
    rejected: 'Rejected',
  },
  licence: (number: string) => `Licence ${number}`,
  applied: (date: string) => `Applied ${date}`,
  decided: (date: string, name: string) => `Recorded ${date} by ${name}`,
  note: 'Note',
  buttons: { approve: 'Approve', reject: 'Reject', ask: 'Ask for details' },
  buttonsFor: {
    approve: (name: string) => `Approve ${name}`,
    reject: (name: string) => `Reject ${name}`,
    // Starts with the words on the button, so it can be spoken by name.
    ask: (name: string) => `Ask for details: ${name}`,
  },
  titles: {
    approve: (name: string) => `Approve ${name}?`,
    reject: (name: string) => `Reject ${name}?`,
    ask: (name: string) => `Ask ${name} for details`,
  },
  bodies: {
    approve: 'This records the approval. It cannot be changed. Nothing is sent to them.',
    reject: 'This records the rejection. It cannot be changed. Nothing is sent to them.',
    ask: 'This records that details are needed. Nothing is sent to them: contact them yourself.',
  },
  confirm: { approve: 'Approve', reject: 'Reject', ask: 'Record' },
  cancel: 'Cancel',
  refusals: { already_decided: 'This application was already decided. Reload the page.' },
} as const;
