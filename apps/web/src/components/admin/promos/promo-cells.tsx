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
    <span className="flex flex-col items-start gap-2">
      <EditButton promo={promo} actions={actions} />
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

/** The card's on/off switch; the table has a button for the same. */
export function PromoSwitch({ promo, actions }: { promo: Promo; actions: PromoActions }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold">
      <input
        type="checkbox"
        role="switch"
        aria-label={words.isOn(promo.code)}
        className="h-6 w-6 cursor-pointer accent-terracotta aria-disabled:opacity-50"
        aria-disabled={actions.isBusy}
        checked={promo.isActive}
        onChange={() => {
          if (!actions.isBusy) actions.onToggle(promo);
        }}
      />
      <span aria-hidden>{words.on}</span>
    </label>
  );
}

export function EditButton({ promo, actions }: { promo: Promo; actions: PromoActions }) {
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={words.editCode(promo.code)}
      onClick={() => actions.onEdit(promo)}
    >
      {words.edit}
    </Button>
  );
}
