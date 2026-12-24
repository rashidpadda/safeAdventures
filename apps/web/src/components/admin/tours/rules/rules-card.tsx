'use client';

import type { PriceRuleRecord, Product } from '@safeadventures/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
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
import { ruleStrings as words } from './strings';

const rowsOf = (tour: Product): RuleRow[] =>
  tour.variants.flatMap((variant) =>
    variant.priceRules.map((rule) => ({
      rule,
      name: `${packageStrings.pax[rule.paxType]} · ${variant.name.en}`,
    })),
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
  const { isBusy, error, run } = useClientAction();
  const rows = rowsOf(tour);
  const close = () => setOpen(null);
  const saved = () => {
    close();
    onChanged();
  };

  async function toggle(rule: PriceRuleRecord, isActive: boolean) {
    const result = await run(async () =>
      (await toursClient()).updatePriceRule(rule.variantId, rule.id, { isActive }),
    );
    if (result?.ok) onChanged();
  }

  const actions = {
    isBlocked: isBusy || !mayPrice,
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
            {kitStrings.actionErrors[error]}
          </p>
        ) : null}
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
      {open?.kind === 'add' || open?.kind === 'edit' ? (
        <RuleDialog
          variants={tour.variants}
          rule={open.kind === 'edit' ? open.row.rule : undefined}
          onClose={close}
          onSaved={saved}
        />
      ) : null}
      {open?.kind === 'delete' ? (
        <DeleteRuleDialog {...open.row} onClose={close} onDeleted={saved} />
      ) : null}
    </Card>
  );
}
