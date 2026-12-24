import { formatMoney, type Permission, type Product } from '@safeadventures/shared';
import { previewFromPrice } from '../draft/package-form';
import { packageStrings as words } from '../draft/package-strings';
import type { TourDraft } from '../draft/use-tour-draft';
import { PackageCard } from './package-card';

/** Packages and their base prices. A tour cannot be read without `catalog.write`. */
export function PricingTab({
  tour,
  draft,
  permissions,
}: {
  tour: Product;
  draft: TourDraft;
  permissions: readonly Permission[];
}) {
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
          mayPrice={permissions.includes('pricing.write')}
        />
      ))}
    </fieldset>
  );
}
