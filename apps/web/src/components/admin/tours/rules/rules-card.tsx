'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import type { PriceRuleRecord, Product } from '@safeadventures/shared';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Card } from '@/components/admin/ui/card';
import { kitStrings } from '@/components/admin/ui/strings';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { packageStrings } from '../draft/package-strings';
import { toursClient } from '../tours-client';
import { DeleteRuleDialog } from './delete-rule-dialog';
import type { RuleRow } from './rule-cells';
import { RuleDialog } from './rule-dialog';
import { RuleList } from './rule-list';
import { changeText, whenText } from './rule-text';
import { ruleStrings as words } from './strings';

const rowsOf = (tour: Product): RuleRow[] =>
  tour.variants.flatMap((variant) =>
    variant.priceRules.map((rule) => {
      const name = `${packageStrings.pax[rule.paxType]} · ${variant.name.en}`;
      const label = `${name}, ${whenText(rule)}, ${changeText(rule)}`;
      return { rule, name, label, types: variant.prices.map((price) => price.paxType) };
    }),
  );

type Open = { kind: 'add' } | { kind: 'edit' | 'delete'; row: RuleRow } | null;

/** The season and day rules of every package. Each change is saved by itself. */
export function RulesCard({
  tour,
  mayPrice,
  onChanged,
}: {
  tour: Product;
  mayPrice: boolean;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState<Open>(null);
  const [isStale, setStale] = useState(false);
  const { isBusy, error, run } = useClientAction();
  const rows = rowsOf(tour);
  const close = () => setOpen(null);
  // The deleted row takes its button with it, so focus moves to "Add rule".
  const addArea = useRef<HTMLDivElement>(null);
  const [deletions, setDeletions] = useState(0);
  useEffect(() => {
    if (deletions === 0) return;
    // After the dialog's own focus return, which also waits a tick.
    const timer = setTimeout(() => addArea.current?.querySelector('button')?.focus());
    return () => clearTimeout(timer);
  }, [deletions]);
  const saved = () => {
    close();
    onChanged();
  };

  async function toggle(rule: PriceRuleRecord, isActive: boolean) {
    const result = await run(async () =>
      (await toursClient()).updatePriceRule(rule.variantId, rule.id, {
        isActive,
        updatedAt: rule.updatedAt,
      }),
    );
    const isOutdated = result?.ok === false && result.error === 'refused';
    setStale(isOutdated && result.reason === 'version_conflict');
    if (result?.ok || isOutdated) onChanged();
  }

  const actions = {
    isBusy,
    mayPrice,
    onToggle: (rule: PriceRuleRecord, isActive: boolean) => void toggle(rule, isActive),
    onEdit: (row: RuleRow) => setOpen({ kind: 'edit', row }),
    onDelete: (row: RuleRow) => setOpen({ kind: 'delete', row }),
  };

  return (
    <Card title={words.title} description={words.intro}>
      <div className="space-y-3">
        {rows.length === 0 ? (
          <p className="text-sm text-ink-muted">{words.none}</p>
        ) : (
          <RuleList rows={rows} actions={actions} />
        )}
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            <ActionError error={error} message={isStale ? kitStrings.versionConflict : undefined} />
          </p>
        ) : null}
        <div ref={addArea}>
          <Button
            variant="outline"
            size="sm"
            disabled={!mayPrice}
            onClick={() => setOpen({ kind: 'add' })}
          >
            <Plus className="h-4 w-4" aria-hidden />
            {words.add}
          </Button>
        </div>
      </div>
      {open?.kind === 'add' || open?.kind === 'edit' ? (
        <RuleDialog
          variants={tour.variants}
          rule={open.kind === 'edit' ? open.row.rule : undefined}
          onClose={close}
          onSaved={saved}
        />
      ) : null}
      {open?.kind === 'delete' ? (
        <DeleteRuleDialog
          {...open.row}
          onClose={close}
          onDeleted={() => {
            saved();
            setDeletions((count) => count + 1);
          }}
        />
      ) : null}
    </Card>
  );
}
