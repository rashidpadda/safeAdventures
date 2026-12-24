import type { Product } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { draftStrings } from '../draft/strings';
import type { TourDraft } from '../draft/use-tour-draft';
import { RowList, type RowPart } from './row-list';
import { tourDetailStrings as words } from './strings';

type Text = Product['highlights'][number];
type Stop = Product['itinerary'][number];
type Question = Product['faqs'][number];

const TEXT_LISTS = [
  'highlights',
  'inclusions',
  'exclusions',
  'importantInfo',
  'whatToBring',
  'pickupZones',
] as const;

const EMPTY: Text = { en: '', ar: '' };
const TEXT_PARTS: RowPart<Text>[] = [
  { read: (row) => row.en, write: (row, en) => ({ ...row, en }), maxLength: 600 },
];
const STOP_PARTS: RowPart<Stop>[] = [
  {
    name: words.rowTitle,
    read: (row) => row.title.en,
    write: (row, en) => ({ ...row, title: { ...row.title, en } }),
    maxLength: 200,
  },
  {
    name: words.rowBody,
    read: (row) => row.body.en,
    write: (row, en) => ({ ...row, body: { ...row.body, en } }),
    maxLength: 1500,
    isLong: true,
  },
];
const QUESTION_PARTS: RowPart<Question>[] = [
  {
    name: words.question,
    read: (row) => row.q.en,
    write: (row, en) => ({ ...row, q: { ...row.q, en } }),
    maxLength: 200,
  },
  {
    name: words.answer,
    read: (row) => row.a.en,
    write: (row, en) => ({ ...row, a: { ...row.a, en } }),
    maxLength: 1500,
    isLong: true,
  },
];

/** The English lists. Each row keeps its Arabic text, which has its own tab. */
export function InclusionsTab({ draft }: { draft: TourDraft }) {
  const { values, errors, edit, isBusy } = draft;
  const names = draftStrings.fields;
  return (
    <fieldset disabled={isBusy} className="min-w-0 space-y-4">
      <Card>
        <div className="space-y-8">
          {TEXT_LISTS.map((field) => (
            <RowList
              key={field}
              title={names[field]}
              rows={values[field]}
              parts={TEXT_PARTS}
              emptyRow={EMPTY}
              maxRows={40}
              error={errors[field]}
              onChange={(rows) => edit(field, rows)}
            />
          ))}
        </div>
      </Card>
      <Card>
        <div className="space-y-8">
          <RowList
            title={names.itinerary}
            rows={values.itinerary}
            parts={STOP_PARTS}
            emptyRow={{ title: EMPTY, body: EMPTY }}
            maxRows={30}
            error={errors.itinerary}
            onChange={(rows) => edit('itinerary', rows)}
          />
          <RowList
            title={names.faqs}
            rows={values.faqs}
            parts={QUESTION_PARTS}
            emptyRow={{ q: EMPTY, a: EMPTY }}
            maxRows={30}
            error={errors.faqs}
            onChange={(rows) => edit('faqs', rows)}
          />
        </div>
      </Card>
    </fieldset>
  );
}
