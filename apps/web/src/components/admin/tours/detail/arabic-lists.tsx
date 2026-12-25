import type { Product } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { replacedAt } from '../draft/list-edits';
import { draftStrings } from '../draft/strings';
import type { TourDraft } from '../draft/use-tour-draft';
import { ArabicPair } from './arabic-pair';
import { tourDetailStrings as words } from './strings';

type Text = Product['highlights'][number];

const TEXT_LISTS = [
  'highlights',
  'inclusions',
  'exclusions',
  'importantInfo',
  'whatToBring',
  'pickupZones',
] as const;

/** One text of a list row: where it is in the row, and how to put it back. */
interface Part<Row> {
  name?: string;
  read: (row: Row) => Text;
  write: (row: Row, text: Text) => Row;
  maxLength: number;
}

function ListTexts<Row>({
  title,
  rows,
  parts,
  error,
  onChange,
}: {
  title: string;
  rows: readonly Row[];
  parts: readonly Part<Row>[];
  error?: string;
  onChange: (rows: Row[]) => void;
}) {
  if (rows.length === 0) return null;
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-[15px] font-bold">{title}</legend>
      {rows.map((row, index) =>
        parts.map((part) => {
          const text = part.read(row);
          const name = [`${title} ${index + 1}`, part.name].filter(Boolean).join(' ');
          return (
            <ArabicPair
              // Rows have no ids; every box is controlled, so position is a safe key.
              key={`${index}-${part.name ?? ''}`}
              name={name}
              english={text.en}
              arabic={text.ar}
              maxLength={part.maxLength}
              onChange={(ar) => onChange(replacedAt(rows, index, part.write(row, { ...text, ar })))}
            />
          );
        }),
      )}
      {error ? (
        <p role="alert" className="text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

const TEXT_PARTS: Part<Text>[] = [
  { read: (row) => row, write: (_row, text) => text, maxLength: 600 },
];
const STOP_PARTS: Part<Product['itinerary'][number]>[] = [
  {
    name: words.rowTitle,
    read: (row) => row.title,
    write: (row, title) => ({ ...row, title }),
    maxLength: 200,
  },
  {
    name: words.rowBody,
    read: (row) => row.body,
    write: (row, body) => ({ ...row, body }),
    maxLength: 1500,
  },
];
const QUESTION_PARTS: Part<Product['faqs'][number]>[] = [
  {
    name: words.question,
    read: (row) => row.q,
    write: (row, q) => ({ ...row, q }),
    maxLength: 200,
  },
  { name: words.answer, read: (row) => row.a, write: (row, a) => ({ ...row, a }), maxLength: 1500 },
];

export function ArabicLists({ draft }: { draft: TourDraft }) {
  const { values, errors, edit, isBusy } = draft;
  const names = draftStrings.fields;
  return (
    <Card title={words.arabic.lists} description={words.arabic.listsHint}>
      <fieldset disabled={isBusy} className="min-w-0 space-y-8">
        {TEXT_LISTS.map((field) => (
          <ListTexts
            key={field}
            title={names[field]}
            rows={values[field]}
            parts={TEXT_PARTS}
            error={errors[field]}
            onChange={(rows) => edit(field, rows)}
          />
        ))}
        <ListTexts
          title={names.itinerary}
          rows={values.itinerary}
          parts={STOP_PARTS}
          error={errors.itinerary}
          onChange={(rows) => edit('itinerary', rows)}
        />
        <ListTexts
          title={names.faqs}
          rows={values.faqs}
          parts={QUESTION_PARTS}
          error={errors.faqs}
          onChange={(rows) => edit('faqs', rows)}
        />
      </fieldset>
    </Card>
  );
}
