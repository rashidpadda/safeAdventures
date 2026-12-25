import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { promoStrings as words } from './strings';

/** At the top on a wide screen; on a phone it stays above the bottom bar (its board). */
export function NewCodeButton({ isFixed, onClick }: { isFixed?: boolean; onClick: () => void }) {
  if (!isFixed) {
    return (
      <Button size="sm" onClick={onClick}>
        <Plus className="h-4 w-4" aria-hidden />
        {words.newCode}
      </Button>
    );
  }
  return (
    <div className="sticky bottom-[77px] z-20">
      <Button size="sm" className="w-full" onClick={onClick}>
        <Plus className="h-4 w-4" aria-hidden />
        {words.newPromoCode}
      </Button>
    </div>
  );
}
