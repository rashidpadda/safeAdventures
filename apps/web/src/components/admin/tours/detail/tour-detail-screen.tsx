'use client';

import type { Product } from '@safeadventures/shared';
import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { PageHeader } from '@/components/admin/ui/page-header';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StaleNotice } from '@/components/admin/ui/stale-notice';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { Tabs } from '@/components/admin/ui/tabs';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { Link } from '@/i18n/routing';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { SaveBar } from '../draft/save-bar';
import { useLeaveWarning } from '@/components/admin/ui/use-leave-warning';
import { useTourDraft } from '../draft/use-tour-draft';
import { toursStrings } from '../strings';
import { useTourPane } from '../tour-pane';
import { toursClient } from '../tours-client';
import { ArabicTab } from './arabic-tab';
import { DetailsTab } from './details-tab';
import { InclusionsTab } from './inclusions-tab';
import { tourDetailStrings as words } from './strings';
import { TourActions } from './tour-actions';
import { PhotosTab } from './photos-tab';
import { PlaceSection } from './place-section';
import { PricingTab } from './pricing-tab';
import { TermsSection } from './terms-section';
import { TourGlance } from './tour-glance';
import { VehicleSection } from './vehicle-section';

const TAB_IDS = ['details', 'pricing', 'inclusions', 'photos', 'arabic'] as const;
const PANEL_ID = 'tour-part';

function Tour({ tour, onChanged }: { tour: Product; onChanged: () => void }) {
  const { permissions } = useStaff();
  const pane = useTourPane();
  const services = useClientQuery('services', async () => (await toursClient()).listServices());
  const service =
    services.state.status === 'ready'
      ? services.state.data.find((entry) => entry.slug === tour.categorySlug)
      : undefined;
  const draft = useTourDraft(tour, onChanged);
  const [tab, setTab] = useState<(typeof TAB_IDS)[number]>('details');
  const isUnsaved = draft.changedNames.length > 0;
  useLeaveWarning(isUnsaved);
  return (
    <>
      <PageHeader
        isSection={pane !== null}
        eyebrow={pane ? undefined : toursStrings.eyebrow}
        title={tour.title.en}
        badges={
          <StatusPill
            tone={tour.status === 'published' ? 'success' : 'neutral'}
            label={toursStrings.status[tour.status]}
          />
        }
        actions={<TourActions tour={tour} isUnsaved={isUnsaved} onChanged={onChanged} />}
      />
      <TourGlance tour={tour} serviceName={service?.name.en ?? tour.categorySlug} />
      <Tabs
        label={words.tabsLabel}
        value={tab}
        onChange={setTab}
        panelId={PANEL_ID}
        items={TAB_IDS.map((id) => ({ id, label: words.tabs[id] }))}
      />
      <div id={PANEL_ID} role="tabpanel" aria-label={words.tabs[tab]} className="space-y-6">
        {tab === 'pricing' ? (
          <PricingTab tour={tour} draft={draft} permissions={permissions} onChanged={onChanged} />
        ) : null}
        {tab === 'photos' ? <PhotosTab draft={draft} /> : null}
        {tab === 'arabic' ? <ArabicTab draft={draft} /> : null}
        {tab === 'inclusions' ? <InclusionsTab draft={draft} /> : null}
        {tab === 'details' ? (
          <>
            <DetailsTab draft={draft} />
            <TermsSection
              draft={draft}
              services={services.state.status === 'ready' ? services.state.data : []}
            />
            <VehicleSection draft={draft} />
            <PlaceSection draft={draft} />
          </>
        ) : null}
      </div>
      <SaveBar draft={draft} />
    </>
  );
}

function Loaded({ productId }: { productId: string }) {
  const pane = useTourPane();
  const { state, isStale, reload, refresh } = useClientQuery(productId, async () =>
    (await toursClient()).get(productId),
  );
  const changed = () => {
    refresh();
    pane?.listChanged();
  };
  if (state.status === 'ready') {
    return (
      <>
        {isStale ? <StaleNotice onRefresh={refresh} /> : null}
        <Tour key={state.data.id} tour={state.data} onChanged={changed} />
      </>
    );
  }
  if (state.status === 'loading' || state.error === 'signedOut') {
    return <StatePanel kind="loading" />;
  }
  if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
  if (state.error === 'notFound') {
    return <StatePanel kind="empty" title={words.notFoundTitle} body={words.notFoundBody} />;
  }
  return <StatePanel kind="error" onRetry={reload} />;
}

/** Above a tour on its own page; beside the list, the list is the way back. */
function PageTop() {
  return (
    <>
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      <Link
        href="/admin/products"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-bold"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        {words.back}
      </Link>
    </>
  );
}

export function TourDetailScreen({ productId }: { productId: string }) {
  const { permissions } = useStaff();
  const pane = useTourPane();
  return (
    <div className="space-y-6">
      {pane ? null : <PageTop />}
      {permissions.includes('catalog.write') ? (
        <Loaded productId={productId} />
      ) : (
        <StatePanel kind="noPermission" />
      )}
    </div>
  );
}
