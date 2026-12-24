/** A price rule in words. Pure. */
import { formatMoney, type PriceRuleRecord } from '@safeadventures/shared';
import { ruleStrings as words } from './strings.ts';

type Conditions = Partial<
  Pick<PriceRuleRecord, 'validFrom' | 'validTo' | 'daysOfWeek' | 'leadDays'>
>;

const dayText = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));

function datesText({ validFrom, validTo }: Conditions): string | null {
  if (validFrom && validTo) return words.range(dayText(validFrom), dayText(validTo));
  if (validFrom) return words.from(dayText(validFrom));
  return validTo ? words.until(dayText(validTo)) : null;
}

export function whenText(rule: Conditions): string {
  const days = [...(rule.daysOfWeek ?? [])].sort((a, b) => a - b).map((day) => words.days[day]);
  const parts = [
    datesText(rule),
    days.length ? days.join(', ') : null,
    rule.leadDays ? words.ahead(rule.leadDays) : null,
  ].filter((part) => part !== null);
  return parts.length ? parts.join(' · ') : words.always;
}

export function changeText(rule: Pick<PriceRuleRecord, 'amountMinor' | 'percent'>): string {
  if (rule.percent === undefined) return formatMoney(rule.amountMinor ?? 0, 'AED', 'en');
  return `${rule.percent > 0 ? '+' : '−'}${Math.abs(rule.percent)}%`;
}

export function statusOf(
  rule: Pick<PriceRuleRecord, 'isActive' | 'validFrom' | 'validTo'> & {
    paxType?: PriceRuleRecord['paxType'];
  },
  today: string,
  /** The guest types the package has a price for. */
  packageTypes: readonly PriceRuleRecord['paxType'][] = [],
): keyof typeof words.status {
  if (!rule.isActive) return 'off';
  if (rule.paxType && packageTypes.length && !packageTypes.includes(rule.paxType)) return 'unused';
  if (rule.validFrom && rule.validFrom > today) return 'scheduled';
  return rule.validTo && rule.validTo < today ? 'ended' : 'running';
}
