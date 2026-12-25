import type { Product } from '@safeadventures/shared';
import { useEffect, useState } from 'react';
import { TextInput } from '@/components/ui/field';
import { formOf, priceBoxesOf, type PaxType } from '../draft/package-form';
import { packageStrings as words } from '../draft/package-strings';
import type { PackageDrafts } from '../draft/use-package-drafts';
import { PackageFields } from './package-fields';
import { PriceInput, priceNote } from './price-input';

/** Tight, so seven columns fit the card beside the tour list. */
const CELL = 'px-2 py-3 align-top';
const BOX = 'h-11 w-[5.5rem] px-2.5 text-sm';
const IN_ROW = new Set(['prices', 'capacity', 'isActive']);

/** One price column: the box, or why there is none. */
function PriceCell({
  column,
  variant,
  drafts,
  mayPrice,
}: {
  column: 'adult' | 'child' | 'infant';
  variant: Product['variants'][number];
  drafts: PackageDrafts;
  mayPrice: boolean;
}) {
  const form = drafts.formFor(variant);
  const boxes = priceBoxesOf(variant, form);
  const isVehicle = boxes.includes('vehicle');
  const paxType: PaxType = column === 'adult' && isVehicle ? 'vehicle' : column;
  if (!boxes.includes(paxType)) {
    return <td className={CELL}>{isVehicle ? words.pax.vehicle : '—'}</td>;
  }
  const note = priceNote(paxType, form, formOf(variant));
  return (
    <td className={CELL}>
      <PriceInput
        aria-label={words.pax[paxType]}
        aria-invalid={drafts.errors[variant.id]?.prices ? true : undefined}
        className={BOX}
        paxType={paxType}
        form={form}
        disabled={!mayPrice}
        onChange={(patch) => drafts.edit(variant, patch)}
      />
      {note ? <span className="mt-1 block text-xs text-ink-muted">{note}</span> : null}
    </td>
  );
}

type RowProps = {
  variant: Product['variants'][number];
  drafts: PackageDrafts;
  mayPrice: boolean;
};

/** Capacity and the on-sale switch, edited in the row itself. */
function StockCells({ variant, drafts }: Omit<RowProps, 'mayPrice'>) {
  const form = drafts.formFor(variant);
  return (
    <>
      <td className={CELL}>
        <TextInput
          aria-label={words.fields.capacity}
          aria-invalid={drafts.errors[variant.id]?.capacity ? true : undefined}
          type="number"
          inputMode="numeric"
          className={BOX}
          value={form.capacity}
          onChange={(event) => drafts.edit(variant, { capacity: event.target.value })}
        />
      </td>
      <td className={CELL}>
        {/* The label is the tap area; the box alone is too small. */}
        <label className="grid h-11 w-11 cursor-pointer place-items-center">
          <input
            type="checkbox"
            aria-label={words.fields.isActive}
            className="h-6 w-6 cursor-pointer accent-terracotta"
            checked={form.isActive}
            onChange={(event) => drafts.edit(variant, { isActive: event.target.checked })}
          />
        </label>
      </td>
    </>
  );
}

/** Under the row: what is wrong with a column, and the boxes the table has no column for. */
function ExtraRows({
  variant,
  drafts,
  mayPrice,
  columns,
  isShown,
}: RowProps & { columns: number; isShown: boolean }) {
  const errors = drafts.errors[variant.id] ?? {};
  const inRow = [errors.prices, errors.capacity, errors.isActive].filter(Boolean);
  if (drafts.unsavedIds.includes(variant.id)) inRow.push(words.notSaved);
  return (
    <>
      {inRow.length > 0 ? (
        <tr>
          <td colSpan={columns} className="px-3 pb-3">
            <p role="alert" className="text-[13px] font-medium text-danger">
              {inRow.join(' ')}
            </p>
          </td>
        </tr>
      ) : null}
      {isShown ? (
        <tr>
          <td colSpan={columns} className="bg-ivory px-3 py-4">
            <div role="group" aria-label={words.detailsOf(variant.name.en)}>
              <PackageFields
                idPrefix={`package-${variant.id}`}
                variant={variant}
                form={drafts.formFor(variant)}
                errors={errors}
                mayPrice={mayPrice}
                switches={['allowChild', 'allowInfant']}
                isInRow
                onChange={(patch) => drafts.edit(variant, patch)}
              />
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

/** A package as a row of the board's table; its other boxes open underneath. */
export function PackageRow({ variant, drafts, mayPrice, columns }: RowProps & { columns: number }) {
  const [isShown, setShown] = useState(false);
  // A new error on a hidden box opens the row, which can still be closed again.
  // Each Save that finds errors makes a new object, so the same error opens the row again.
  const found = drafts.errors[variant.id];
  useEffect(() => {
    if (Object.keys(found ?? {}).some((field) => !IN_ROW.has(field))) setShown(true);
  }, [found]);
  return (
    <>
      <tr className="border-t border-line">
        {/* A long name wraps, even inside a word, rather than pushing the table out. */}
        <th scope="row" className={`${CELL} text-start font-bold [overflow-wrap:anywhere]`}>
          {variant.name.en}
          <span className="block text-xs font-medium text-ink-muted">
            {words.kinds[drafts.formFor(variant).kind]}
          </span>
        </th>
        {(['adult', 'child', 'infant'] as const).map((column) => (
          <PriceCell key={column} {...{ column, variant, drafts, mayPrice }} />
        ))}
        <StockCells variant={variant} drafts={drafts} />
        <td className={CELL}>
          <button
            type="button"
            aria-label={words.detailsOf(variant.name.en)}
            aria-expanded={isShown}
            className="h-11 rounded-xl border border-line-strong px-3 text-sm font-bold"
            onClick={() => setShown(!isShown)}
          >
            {words.columns.details}
          </button>
        </td>
      </tr>
      <ExtraRows {...{ variant, drafts, mayPrice, columns, isShown }} />
    </>
  );
}
