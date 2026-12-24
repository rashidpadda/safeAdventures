'use client';

import { CUSTOMER_SEGMENTS, type CustomerSegment } from '@safeadventures/shared';
import { useEffect, useState } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { CsvExportButton } from '@/components/admin/ui/csv-export-button';
import { FilterBar } from '@/components/admin/ui/filter-bar';
import { Pager } from '@/components/admin/ui/pager';
import { StaleNotice } from '@/components/admin/ui/stale-notice';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { Tabs } from '@/components/admin/ui/tabs';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { CustomerList } from './customer-list';
import { customersClient } from './customers-client';
import { customerStrings as words } from './strings';

const PANEL_ID = 'customer-segment';
/** So a name being typed is read once, not letter by letter. */
const SEARCH_PAUSE_MS = 300;

/** The search is kept here and not in the address: a name or email must not reach a log. */
export function CustomersBoard() {
  const mayExport = useStaff().permissions.includes('customers.export');
  const [text, setText] = useState('');
  const [query, setQuery] = useState({ q: '', segment: 'all' as CustomerSegment, page: 1 });
  useEffect(() => {
    const timer = setTimeout(() => {
      const q = text.trim();
      setQuery((current) => (current.q === q ? current : { ...current, q, page: 1 }));
    }, SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  const { state, isStale, reload, refresh } = useClientQuery(JSON.stringify(query), async () =>
    (await customersClient()).list(query),
  );

  function content() {
    if (state.status !== 'ready') {
      if (state.status === 'loading' || state.error === 'signedOut') {
        return <StatePanel kind="loading" />;
      }
      if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
      return <StatePanel kind="error" onRetry={reload} />;
    }
    const { items, total, pageSize } = state.data;
    if (items.length === 0) return <StatePanel kind="empty" title={words.none} />;
    return (
      <>
        <CustomerList people={items} />
        <Pager
          page={query.page}
          pageSize={pageSize}
          total={total}
          onPageChange={(page) => setQuery((current) => ({ ...current, page }))}
        />
      </>
    );
  }

  return (
    <>
      {isStale ? <StaleNotice onRefresh={refresh} /> : null}
      <FilterBar searchLabel={words.search} searchValue={text} onSearchChange={setText}>
        {mayExport ? (
          <CsvExportButton
            fileName="customers.csv"
            load={async () =>
              (await customersClient()).exportCsv({ q: text.trim(), segment: query.segment })
            }
          />
        ) : null}
      </FilterBar>
      <Tabs
        label={words.segmentsLabel}
        value={query.segment}
        onChange={(segment) => setQuery((current) => ({ ...current, segment, page: 1 }))}
        panelId={PANEL_ID}
        items={CUSTOMER_SEGMENTS.map((id) => ({ id, label: words.segments[id] }))}
      />
      <div id={PANEL_ID} role="tabpanel" aria-label={words.segments[query.segment]}>
        <div className="space-y-4">{content()}</div>
      </div>
    </>
  );
}
