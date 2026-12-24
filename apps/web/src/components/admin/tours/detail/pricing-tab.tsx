import { formatMoney, type Permission, type Product } from '@safeadventures/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { previewFromPrice } from '../draft/package-form';
import { packageStrings as words } from '../draft/package-strings';
import type { TourDraft } from '../draft/use-tour-draft';
import { AddPackageDialog } from './add-package-dialog';
import { PackageCard } from './package-card';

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
  const from = previewFromPrice(
    tour.variants.map((variant) => ({ variant, form: draft.packages.formFor(variant) })),
  );
  return (
    <fieldset disabled={draft.isBusy} className="min-w-0 space-y-4">
      <p className="text-sm font-bold" role="status">
        {words.from(formatMoney(from, 'AED', 'en'))}
      </p>
      {tour.variants.map((variant) => (
        <PackageCard
          key={variant.id}
          variant={variant}
          drafts={draft.packages}
          mayPrice={mayPrice}
        />
      ))}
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
  );
}
