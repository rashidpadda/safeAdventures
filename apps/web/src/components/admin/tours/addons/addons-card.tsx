'use client';

import { ActionError } from '@/components/admin/ui/action-error';
import type { Addon, Product } from '@safeadventures/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Card } from '@/components/admin/ui/card';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { toursClient } from '../tours-client';
import { AddonDialog } from './addon-dialog';
import { AddonList } from './addon-list';
import { addonStrings as words } from './strings';

type Open = { kind: 'add' } | { kind: 'edit'; addon: Addon } | null;

/**
 * The tour's extras. Each change is saved by itself. The price is part of a new extra, so adding
 * or editing one needs the pricing permission; taking one off sale does not.
 */
export function AddonsCard({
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

  async function toggle(addon: Addon, isActive: boolean) {
    const result = await run(async () =>
      (await toursClient()).updateAddon(tour.id, addon.id, { isActive }),
    );
    if (result?.ok) onChanged();
  }

  const actions = {
    isBusy,
    mayPrice,
    onToggle: (addon: Addon, isActive: boolean) => void toggle(addon, isActive),
    onEdit: (addon: Addon) => setOpen({ kind: 'edit', addon }),
  };

  return (
    <Card title={words.title} description={words.intro}>
      <div className="space-y-3">
        {tour.addons.length === 0 ? (
          <p className="text-sm text-ink-muted">{words.none}</p>
        ) : (
          <AddonList addons={tour.addons} actions={actions} />
        )}
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            <ActionError error={error} />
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
      {open ? (
        <AddonDialog
          tourId={tour.id}
          addon={open.kind === 'edit' ? open.addon : undefined}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null);
            onChanged();
          }}
        />
      ) : null}
    </Card>
  );
}
