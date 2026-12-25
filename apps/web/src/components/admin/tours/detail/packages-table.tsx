import type { Product } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { packageStrings as words } from '../draft/package-strings';
import type { PackageDrafts } from '../draft/use-package-drafts';
import { PackageRow } from './package-row';

const HEADERS = [
  words.columns.package,
  words.columns.adult,
  words.pax.child,
  words.pax.infant,
  words.fields.capacity,
  words.columns.onSale,
  words.columns.details,
];

/** The board's packages table: the desktop layout. */
export function PackagesTable({
  variants,
  drafts,
  mayPrice,
}: {
  variants: Product['variants'];
  drafts: PackageDrafts;
  mayPrice: boolean;
}) {
  return (
    <Card title={words.fields.prices}>
      <table aria-label={words.table} className="w-full border-collapse text-sm">
        <thead className="bg-ivory">
          <tr>
            {HEADERS.map((header) => (
              <th
                key={header}
                scope="col"
                className="px-2 py-3 text-start text-xs font-bold uppercase tracking-wide text-ink-muted"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {variants.map((variant) => (
            <PackageRow
              key={variant.id}
              columns={HEADERS.length}
              {...{ variant, drafts, mayPrice }}
            />
          ))}
        </tbody>
      </table>
      {mayPrice ? null : <p className="mt-2 text-[13px] text-ink-muted">{words.noPricing}</p>}
    </Card>
  );
}
