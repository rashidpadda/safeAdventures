import { gulfDate, type PriceRuleRecord } from '@safeadventures/shared';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { Button } from '@/components/ui/button';
import { statusOf } from './rule-text';
import { ruleStrings as words } from './strings';

export interface RuleRow {
  rule: PriceRuleRecord;
  /** Guest type and package: a rule has no name of its own. */
  name: string;
  /** Name, days and change, so two rules of one package can be told apart. */
  label: string;
  /** The guest types the package has a price for. */
  types: readonly PriceRuleRecord['paxType'][];
}

export interface RuleActions {
  isBusy: boolean;
  mayPrice: boolean;
  onToggle: (rule: PriceRuleRecord, isActive: boolean) => void;
  onEdit: (row: RuleRow) => void;
  onDelete: (row: RuleRow) => void;
}

const TONES = {
  running: 'success',
  scheduled: 'info',
  ended: 'neutral',
  off: 'neutral',
  unused: 'neutral',
} as const;

export function RuleStatus({ rule, types }: Pick<RuleRow, 'rule' | 'types'>) {
  const status = statusOf(rule, gulfDate(new Date()), types);
  return <StatusPill tone={TONES[status]} label={words.status[status]} />;
}

export function RuleSwitch({ rule, label, actions }: RuleRow & { actions: RuleActions }) {
  return (
    <label className="grid h-11 w-11 cursor-pointer place-items-center">
      <input
        type="checkbox"
        aria-label={words.onFor(label)}
        className="h-6 w-6 cursor-pointer accent-terracotta aria-disabled:opacity-50"
        disabled={!actions.mayPrice}
        // Not `disabled` while saving: that would throw keyboard focus off the box.
        aria-disabled={actions.isBusy}
        checked={rule.isActive}
        onChange={(event) => {
          if (!actions.isBusy) actions.onToggle(rule, event.target.checked);
        }}
      />
    </label>
  );
}

export function RuleButtons({ row, actions }: { row: RuleRow; actions: RuleActions }) {
  return (
    <span className="flex gap-2">
      <Button
        variant="outline"
        size="sm"
        aria-label={words.editFor(row.label)}
        disabled={actions.isBusy || !actions.mayPrice}
        onClick={() => actions.onEdit(row)}
      >
        {words.edit}
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="text-danger"
        aria-label={words.deleteFor(row.label)}
        disabled={actions.isBusy || !actions.mayPrice}
        onClick={() => actions.onDelete(row)}
      >
        {words.delete}
      </Button>
    </span>
  );
}
