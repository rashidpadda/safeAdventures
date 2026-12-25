'use client';

import type { PaymentList as PaymentPage, PaymentRow } from '@safeadventures/shared';
import { useEffect, useRef, useState } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { Card } from '@/components/admin/ui/card';
import { CsvExportButton } from '@/components/admin/ui/csv-export-button';
import { Pager } from '@/components/admin/ui/pager';
import { StaleNotice } from '@/components/admin/ui/stale-notice';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { money } from './money';
import { NO_FILTERS, PaymentFilters, queryOf, type Filters } from './payment-filters';
import { PaymentList } from './payment-list';
import { paymentsClient } from './payments-client';
import { RefundDialog } from './refund-dialog';
import type { RefundKeys } from './refund-form';
import { paymentStrings as words } from './strings';

function Totals({ totals }: { totals: PaymentPage['totals'] }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      {(['collectedMinor', 'refundedMinor', 'dueMinor'] as const).map((key) => (
        <Card key={key}>
          <dt className="text-sm font-semibold text-ink-muted">{words.totals[key]}</dt>
          <dd className="text-2xl font-extrabold">{money(totals[key])}</dd>
          <dd className="text-xs text-ink-muted">{words.totalsNote}</dd>
        </Card>
      ))}
    </dl>
  );
}

export function PaymentsBoard() {
  const mayRefund = useStaff().permissions.includes('refunds.issue');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  // The last dates that made sense stay in use while one is being changed.
  const lastQuery = useRef(queryOf(NO_FILTERS));
  lastQuery.current = queryOf(filters) ?? lastQuery.current;
  const query = { ...lastQuery.current, page };
  const { state, isStale, isReading, reload, refresh } = useClientQuery(
    JSON.stringify(query),
    async () => (await paymentsClient()).list(query),
  );
  const [refunding, setRefunding] = useState<PaymentRow | null>(null);
  const [notice, setNotice] = useState('');
  const noticeLine = useRef<HTMLParagraphElement>(null);
  // Counted so the keyboard moves to the outcome: a fully refunded row loses its button.
  const [refunds, setRefunds] = useState(0);
  useEffect(() => {
    if (refunds === 0) return;
    const timer = setTimeout(() => noticeLine.current?.focus());
    return () => clearTimeout(timer);
  }, [refunds]);
  // Kept while the screen is open, so trying the same refund again reuses its key.
  const keys = useRef<RefundKeys>(new Map());

  function content() {
    if (state.status !== 'ready') {
      if (state.status === 'loading' || state.error === 'signedOut') {
        return <StatePanel kind="loading" />;
      }
      if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
      return <StatePanel kind="error" onRetry={reload} />;
    }
    const { items, total, pageSize, totals } = state.data;
    return (
      <>
        <Totals totals={totals} />
        {items.length === 0 ? (
          <StatePanel kind="empty" title={words.none} />
        ) : (
          <PaymentList
            rows={items}
            mayRefund={mayRefund}
            isBlocked={isStale || isReading}
            onRefund={setRefunding}
          />
        )}
        <Pager page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </>
    );
  }

  return (
    <>
      {isStale ? <StaleNotice onRefresh={refresh} /> : null}
      <PaymentFilters
        filters={filters}
        onChange={(patch) => {
          setFilters((current) => ({ ...current, ...patch }));
          setPage(1);
        }}
      />
      <CsvExportButton
        fileName="payments.csv"
        load={async () => (await paymentsClient()).exportCsv(lastQuery.current ?? {})}
      />
      <p ref={noticeLine} tabIndex={-1} role="status" className="text-sm font-semibold">
        {notice}
      </p>
      {content()}
      {refunding ? (
        <RefundDialog
          row={refunding}
          keys={keys.current}
          // However it is left, the list is read again before anything else is refunded.
          onClose={() => {
            setRefunding(null);
            refresh();
          }}
          onDone={(amountMinor) => {
            setNotice(words.done(money(amountMinor), refunding.reference));
            setRefunding(null);
            setRefunds((count) => count + 1);
            refresh();
          }}
        />
      ) : null}
    </>
  );
}
