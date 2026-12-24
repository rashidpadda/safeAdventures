import { formatMoney, type Permission, type Product } from '@safeadventures/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useMediaQuery } from '@/components/admin/ui/use-media-query';
import { Button } from '@/components/ui/button';
import { previewFromPrice } from '../draft/package-form';
import { AddonsCard } from '../addons/addons-card';
import { packageStrings as words } from '../draft/package-strings';
import { RulesCard } from '../rules/rules-card';
import type { TourDraft } from '../draft/use-tour-draft';
import { AddPackageDialog } from './add-package-dialog';
import { PackageCard } from './package-card';
import { PackagesTable } from './packages-table';

/** Packages and their base prices. A tour cannot be read without `catalog.write`. */
export function PricingTab({
  tour,
  draft,
  permissions,
  onChanged,
}: {
  tour: Product;
  draft: TourDraft;
  permissions: readonly Permission[];
  /** Reads the tour again, after something was saved outside the page's draft. */
  onChanged: () => void;
}) {
  const [isAdding, setAdding] = useState(false);
  const mayPrice = permissions.includes('pricing.write');
  const isDesktop = useMediaQuery('(min-width: 1280px)');
  // As saved last, which may be ahead of the tour being read again.
  const { variants } = draft.saved;
  const from = previewFromPrice(
    variants.map((variant) => ({ variant, form: draft.packages.formFor(variant) })),
  );
  return (
    <div className="min-w-0 space-y-4">
      <fieldset disabled={draft.isBusy} className="min-w-0 space-y-4">
        <p className="text-sm font-bold" role="status">
          {words.from(from === null ? '—' : formatMoney(from, 'AED', 'en'))}
        </p>
        {isDesktop ? (
          <PackagesTable variants={variants} drafts={draft.packages} mayPrice={mayPrice} />
        ) : (
          variants.map((variant) => (
            <PackageCard key={variant.id} {...{ variant, mayPrice }} drafts={draft.packages} />
          ))
        )}
        {/* A new package needs a price. */}
        <Button variant="outline" size="sm" disabled={!mayPrice} onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" aria-hidden />
          {words.add}
        </Button>
        {isAdding ? (
          <AddPackageDialog
            tourId={tour.id}
            onClose={() => setAdding(false)}
            onAdded={() => {
              setAdding(false);
              onChanged();
            }}
          />
        ) : null}
      </fieldset>
      {/* Outside the draft: rules and extras are saved on their own, from the tour as last read. */}
      <RulesCard tour={tour} mayPrice={mayPrice} onChanged={onChanged} />
      <AddonsCard tour={tour} mayPrice={mayPrice} onChanged={onChanged} />
    </div>
  );
}
