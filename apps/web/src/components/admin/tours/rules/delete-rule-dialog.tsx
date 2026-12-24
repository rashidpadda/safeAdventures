'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import type { PriceRuleRecord } from '@safeadventures/shared';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { toursClient } from '../tours-client';
import { ruleStrings as words } from './strings';

export function DeleteRuleDialog({
  rule,
  label,
  onClose,
  onDeleted,
}: {
  rule: PriceRuleRecord;
  label: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { isBusy, error, run } = useClientAction();

  async function remove() {
    const result = await run(async () =>
      (await toursClient()).deletePriceRule(rule.variantId, rule.id),
    );
    if (result?.ok) onDeleted();
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={words.deleteTitle}
      description={words.deleteBody(label)}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {words.keep}
          </Button>
          <Button variant="dark" disabled={isBusy} onClick={() => void remove()}>
            {words.delete}
          </Button>
        </>
      }
    >
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} />
        </p>
      ) : null}
    </Dialog>
  );
}
