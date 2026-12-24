'use client';

import type { Product } from '@safeadventures/shared';
import { useStaff } from '@/components/admin/shell/staff-context';
import { PageHeader } from '@/components/admin/ui/page-header';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { Link } from '@/i18n/routing';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { toursStrings } from '../strings';
import { toursClient } from '../tours-client';
import { tourDetailStrings as words } from './strings';
import { TourActions } from './tour-actions';
import { TourGlance } from './tour-glance';

function Tour({ tour, onChanged }: { tour: Product; onChanged: () => void }) {
  const services = useClientQuery('services', async () => (await toursClient()).listServices());
  const service =
    services.state.status === 'ready'
      ? services.state.data.find((entry) => entry.slug === tour.categorySlug)
      : undefined;
  return (
    <>
      <PageHeader
        eyebrow={toursStrings.eyebrow}
        title={tour.title.en}
        badges={
          <StatusPill
            tone={tour.status === 'published' ? 'success' : 'neutral'}
            label={toursStrings.status[tour.status]}
          />
        }
        actions={<TourActions tour={tour} onChanged={onChanged} />}
      />
      <TourGlance tour={tour} serviceName={service?.name.en ?? tour.categorySlug} />
    </>
  );
}

function Loaded({ productId }: { productId: string }) {
  const { state, reload, refresh } = useClientQuery(productId, async () =>
    (await toursClient()).get(productId),
  );
  if (state.status === 'ready') return <Tour tour={state.data} onChanged={refresh} />;
  if (state.status === 'loading' || state.error === 'signedOut') {
    return <StatePanel kind="loading" />;
  }
  if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
  if (state.error === 'notFound') {
    return <StatePanel kind="empty" title={words.notFoundTitle} body={words.notFoundBody} />;
  }
  return <StatePanel kind="error" onRetry={reload} />;
}

export function TourDetailScreen({ productId }: { productId: string }) {
  const { permissions } = useStaff();
  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      <Link href="/admin/products" className="inline-flex min-h-11 items-center text-sm font-bold">
        ← {words.back}
      </Link>
      {permissions.includes('catalog.write') ? (
        <Loaded productId={productId} />
      ) : (
        <StatePanel kind="noPermission" />
      )}
    </div>
  );
}
