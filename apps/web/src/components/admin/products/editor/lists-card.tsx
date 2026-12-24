'use client';

import { LocalizedInput } from '../../../admin-kit';
import type { LocalizedText } from '../../catalog-types';
import { EditorCard } from './editor-card';

const LISTS = [
  ['highlights', 'Highlights'],
  ['inclusions', 'Included'],
  ['exclusions', 'Not included'],
  ['importantInfo', 'Good to know'],
] as const;

export type ListKey = (typeof LISTS)[number][0];
/** Each list as the two text boxes show it. */
export type ListText = Record<ListKey, LocalizedText>;

export function ListsCard({
  listText,
  onChange,
}: {
  listText: ListText;
  onChange: (key: ListKey, value: LocalizedText) => void;
}) {
  return (
    <EditorCard title="Lists on the product page">
      <p className="text-sm text-ink-muted">
        One item per line. Line 1 in English matches line 1 in Arabic.
      </p>
      {LISTS.map(([key, label]) => (
        <LocalizedInput
          key={key}
          label={label}
          multiline
          value={listText[key]}
          onChange={(value) => onChange(key, value)}
        />
      ))}
    </EditorCard>
  );
}
