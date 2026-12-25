'use client';

import type { OrderDetail } from '@safeadventures/shared';
import { useState, type ReactNode } from 'react';
import { Card } from '@/components/admin/ui/card';
import { formatMoment } from '@/components/admin/ui/format-date';
import { useMediaQuery } from '@/components/admin/ui/use-media-query';
import { Button } from '@/components/ui/button';
import { activityOf } from './detail-view';
import { detailStrings as words } from './strings';

const PHONE_LIMIT = 3;

/** Notes and recorded changes. `children` is where the note form goes. */
export function ActivityCard({ order, children }: { order: OrderDetail; children?: ReactNode }) {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const [isAllShown, setAllShown] = useState(false);
  const activity = activityOf(order);
  const isShortened = isPhone && !isAllShown && activity.length > PHONE_LIMIT;
  const shown = isShortened ? activity.slice(0, PHONE_LIMIT) : activity;
  return (
    <Card title={words.activity}>
      {activity.length === 0 ? (
        <p className="text-sm text-ink-muted">{words.noActivity}</p>
      ) : (
        <ol className="space-y-4 text-sm">
          {shown.map((entry, index) => (
            <li key={index} className="border-s-2 border-line ps-3">
              <p className="font-bold">{entry.title}</p>
              <p className="text-xs text-ink-muted">
                {formatMoment(entry.createdAt)} · {entry.by}
              </p>
              {entry.text ? <p className="mt-1 break-words">{entry.text}</p> : null}
            </li>
          ))}
        </ol>
      )}
      {isShortened ? (
        <Button variant="ghost" size="sm" className="mt-3" onClick={() => setAllShown(true)}>
          {words.allActivity}
        </Button>
      ) : null}
      {children}
    </Card>
  );
}
