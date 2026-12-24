import { gulfDate, type PriceRuleRecord } from '@safeadventures/shared';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { Button } from '@/components/ui/button';
import { statusOf, whenText } from './rule-text';
import { ruleStrings as words } from './strings';

export interface RuleRow {
  rule: PriceRuleRecord;
  /** Guest type and package: a rule has no name of its own. */
  name: string;
}

export interface RuleActions {
  isBlocked: boolean;
  onToggle: (rule: PriceRuleRecord, isActive: boolean) => void;
  onEdit: (row: RuleRow) => void;
  onDelete: (row: RuleRow) => void;
}

const TONES = { running: 'success', scheduled: 'info', ended: 'neutral', off: 'neutral' } as const;

export function RuleStatus({ rule }: { rule: PriceRuleRecord }) {
  const status = statusOf(rule, gulfDate(new Date()));
  return <StatusPill tone={TONES[status]} label={words.status[status]} />;
}

export function RuleSwitch({ rule, name, actions }: RuleRow & { actions: RuleActions }) {
  return (
    <label className="grid h-11 w-11 cursor-pointer place-items-center">
      <input
        type="checkbox"
        aria-label={words.onFor(`${name}, ${whenText(rule)}`)}
        className="h-6 w-6 cursor-pointer accent-terracotta"
        disabled={actions.isBlocked}
        checked={rule.isActive}
        onChange={(event) => actions.onToggle(rule, event.target.checked)}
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
        aria-label={words.editFor(row.name)}
        disabled={actions.isBlocked}
        onClick={() => actions.onEdit(row)}
      >
        {words.edit}
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="text-danger"
        aria-label={words.deleteFor(row.name)}
        disabled={actions.isBlocked}
        onClick={() => actions.onDelete(row)}
      >
        {words.delete}
      </Button>
    </span>
  );
}
