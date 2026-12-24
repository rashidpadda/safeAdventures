/** Words of the unsaved draft and its save bar. */
export const draftStrings = {
  region: 'Unsaved changes',
  summary: (names: string[]) =>
    `${names.length} unsaved ${names.length === 1 ? 'change' : 'changes'}: ${names.join(', ')}`,
  save: 'Save',
  saving: 'Saving…',
  discard: 'Discard',
  invalid: 'Fix the marked fields, then save.',
  slugTaken: 'Another tour already uses that web address.',
  leave: 'You have unsaved changes. Leave and lose them?',
  fields: {
    title: 'Name',
    summary: 'Summary',
    description: 'Description',
    durationMinutes: 'Duration',
    featured: 'Featured',
  },
  errors: {
    title: 'Enter the name in English.',
    summary: 'The summary is too long.',
    description: 'The description is too long.',
    durationMinutes: 'Enter whole minutes, from 15 to 1440.',
    featured: 'This value is not valid.',
  },
} as const;
