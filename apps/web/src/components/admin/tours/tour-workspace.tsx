'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { useMediaQuery } from '@/components/admin/ui/use-media-query';
import { useRouter } from '@/i18n/routing';
import { isMockDataEnabled, moduleSource } from '@/lib/admin-api/registry';
import { Catalogue } from './catalogue';
import { groupOf } from './summary';
import { TourPaneContext } from './tour-pane';
import { toursClient } from './tours-client';

const SPLIT_FROM = '(min-width: 1440px)';

/** Beside the list some tour is always open, and the address says which. */
function useFirstTour(isNeeded: boolean, attempt: number) {
  const router = useRouter();
  useEffect(() => {
    if (!isNeeded) return;
    let isCurrent = true;
    void (async () => {
      const result = await (await toursClient()).list();
      if (!isCurrent || !result.ok) return;
      const inOrder = [...result.data].sort((a, b) => a.order - b.order);
      const first = inOrder.find((tour) => groupOf(tour) === 'safaris') ?? inOrder[0];
      if (first) router.replace(`/admin/products/${first.id}`);
    })();
    return () => {
      isCurrent = false;
    };
  }, [isNeeded, attempt, router]);
}

/**
 * Wraps the tour pages. From desktop width the list stays on the left of the open tour. The page
 * keeps its place in the tree at every width, so resizing never drops what was typed.
 */
export function TourWorkspace({ children }: { children: ReactNode }) {
  const { permissions } = useStaff();
  const selectedId = useSelectedLayoutSegment() ?? undefined;
  const isWide = useMediaQuery(SPLIT_FROM);
  const source = moduleSource('tours');
  const isSplit =
    isWide && (source === 'mock' || source === 'live') && permissions.includes('catalog.write');
  const [changes, setChanges] = useState(0);
  const listChanged = useCallback(() => setChanges((count) => count + 1), []);
  const pane = useMemo(() => ({ listChanged }), [listChanged]);
  useFirstTour(isSplit && !selectedId, changes);
  return (
    <div className="space-y-6">
      {isSplit && isMockDataEnabled ? <SampleDataBanner /> : null}
      <div
        className={isSplit ? 'grid grid-cols-[300px_minmax(0,1fr)] items-start gap-6' : undefined}
      >
        {isSplit ? (
          <Catalogue
            isSplit
            selectedId={selectedId}
            readKey={`${selectedId}:${changes}`}
            onRetry={listChanged}
          />
        ) : null}
        <div className="min-w-0">
          <TourPaneContext.Provider value={isSplit ? pane : null}>
            {children}
          </TourPaneContext.Provider>
        </div>
      </div>
    </div>
  );
}
