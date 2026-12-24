import { gulfDate, type Promo } from '@safeadventures/shared';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { Button } from '@/components/ui/button';
import { statusOf } from './promo-view';
import { promoStrings as words } from './strings';

export interface PromoActions {
  isBusy: boolean;
  onEdit: (promo: Promo) => void;
  onToggle: (promo: Promo) => void;
}

const TONES = {
  live: 'success',
  scheduled: 'info',
  ended: 'neutral',
  off: 'neutral',
  usedUp: 'neutral',
} as const;

export function PromoStatus({ promo }: { promo: Promo }) {
  const status = statusOf(promo, gulfDate(new Date()));
  return <StatusPill tone={TONES[status]} label={words.status[status]} />;
}

export function PromoButtons({ promo, actions }: { promo: Promo; actions: PromoActions }) {
  const { isActive, code } = promo;
  return (
    <span className="flex gap-2">
      <Button
        variant="outline"
        size="sm"
        aria-label={words.editCode(code)}
        onClick={() => actions.onEdit(promo)}
      >
        {words.edit}
      </Button>
      {/* `aria-disabled`, so the keyboard stays on the button while the change is sent. */}
      <Button
        variant="outline"
        size="sm"
        aria-label={isActive ? words.pauseCode(code) : words.resumeCode(code)}
        aria-disabled={actions.isBusy}
        onClick={() => {
          if (!actions.isBusy) actions.onToggle(promo);
        }}
      >
        {isActive ? words.pause : words.resume}
      </Button>
    </span>
  );
}
