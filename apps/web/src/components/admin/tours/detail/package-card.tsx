import type { Product } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { formOf } from '../draft/package-form';
import { packageStrings as words } from '../draft/package-strings';
import type { PackageDrafts } from '../draft/use-package-drafts';
import { PackageFields } from './package-fields';

export function PackageCard({
  variant,
  drafts,
  mayPrice,
}: {
  variant: Product['variants'][number];
  drafts: PackageDrafts;
  mayPrice: boolean;
}) {
  return (
    <Card title={variant.name.en}>
      {drafts.unsavedIds.includes(variant.id) ? (
        <p role="alert" className="mb-3 text-sm font-medium text-danger">
          {words.notSaved}
        </p>
      ) : null}
      <PackageFields
        idPrefix={`package-${variant.id}`}
        variant={variant}
        form={drafts.formFor(variant)}
        saved={formOf(variant)}
        errors={drafts.errors[variant.id] ?? {}}
        mayPrice={mayPrice}
        switches={['allowChild', 'allowInfant', 'isActive']}
        onChange={(patch) => drafts.edit(variant, patch)}
      />
    </Card>
  );
}
