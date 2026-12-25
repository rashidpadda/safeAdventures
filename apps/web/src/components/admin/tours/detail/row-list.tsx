'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { TextArea, TextInput } from '@/components/ui/field';
import { movedBy, replacedAt, without } from '../draft/list-edits';
import { tourDetailStrings as words } from './strings';

/** One box of a row: how to read its English text and how to write it back. */
export interface RowPart<Row> {
  name?: string;
  read: (row: Row) => string;
  write: (row: Row, text: string) => Row;
  maxLength: number;
  isLong?: boolean;
}

const ICON =
  'grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line-strong disabled:opacity-40';

/** A list staff can add to, reorder and remove from. */
/** Moves the focus once the list has been drawn again. */
function useFocusAfterChange(group: RefObject<HTMLFieldSetElement | null>) {
  const [selector, setSelector] = useState<string | null>(null);
  useEffect(() => {
    if (selector === null) return;
    group.current?.querySelector<HTMLElement>(selector)?.focus();
    setSelector(null);
  }, [selector, group]);
  return setSelector;
}

export function RowList<Row>({
  title,
  rows,
  parts,
  emptyRow,
  maxRows,
  error,
  onChange,
}: {
  title: string;
  rows: readonly Row[];
  parts: readonly RowPart<Row>[];
  emptyRow: Row;
  maxRows: number;
  error?: string;
  onChange: (rows: Row[]) => void;
}) {
  const group = useRef<HTMLFieldSetElement>(null);
  const focusNext = useFocusAfterChange(group);

  function move(index: number, step: -1 | 1) {
    onChange(movedBy(rows, index, step));
    // Follow the row: its arrow in the same direction, or the other one once it reaches an end.
    const target = index + step;
    const isAtEnd = target === 0 || target === rows.length - 1;
    const arrow = (step === -1) !== isAtEnd ? 'up' : 'down';
    focusNext(`li:nth-child(${target + 1}) [data-move="${arrow}"]`);
  }

  return (
    <fieldset ref={group} className="min-w-0 space-y-3">
      <legend className="text-[15px] font-bold">{title}</legend>
      <ol className="space-y-3">
        {rows.map((row, index) => {
          const label = `${title} ${index + 1}`;
          return (
            // Rows have no ids; every box is controlled, so position is a safe key.
            <li key={index} className="flex flex-wrap items-start gap-2 sm:flex-nowrap">
              <div className="w-full min-w-0 space-y-2 sm:flex-1">
                {parts.map((part) => {
                  const Box = part.isLong ? TextArea : TextInput;
                  return (
                    <label key={part.name ?? ''} className="block">
                      {/* A row of two boxes needs telling apart on screen, not only by name. */}
                      {part.name ? (
                        <span className="mb-1 block text-[13px] font-semibold">{part.name}</span>
                      ) : null}
                      <Box
                        aria-label={part.name ? `${label} ${part.name}` : label}
                        maxLength={part.maxLength}
                        value={part.read(row)}
                        onChange={(event) =>
                          onChange(replacedAt(rows, index, part.write(row, event.target.value)))
                        }
                      />
                    </label>
                  );
                })}
              </div>
              <button
                type="button"
                className={ICON}
                aria-label={words.moveUp(label)}
                data-move="up"
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                className={ICON}
                aria-label={words.moveDown(label)}
                data-move="down"
                disabled={index === rows.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                className={ICON}
                aria-label={words.removeRow(label)}
                onClick={() => {
                  onChange(without(rows, index));
                  focusNext('[data-add]');
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </li>
          );
        })}
      </ol>
      {error ? (
        <p role="alert" className="text-[13px] font-medium text-danger">
          {error}
        </p>
      ) : null}
      <Button
        data-add
        variant="outline"
        size="sm"
        aria-label={words.addTo(title)}
        disabled={rows.length >= maxRows}
        onClick={() => {
          onChange([...rows, emptyRow]);
          focusNext('li:last-child input, li:last-child textarea');
        }}
      >
        <Plus className="h-4 w-4" aria-hidden />
        {words.add}
      </Button>
    </fieldset>
  );
}
