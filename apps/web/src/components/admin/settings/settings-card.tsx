import type { SiteSettings } from '@safeadventures/shared';
import type { ReactNode } from 'react';

/** What every card of the site settings form receives. */
export interface SettingsCardProps {
  settings: SiteSettings;
  onChange: (settings: SiteSettings) => void;
}

/** A titled card of the old settings screen, kept as it looked before the move. */
export function SettingsCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-4 rounded-3xl border border-sand-300 bg-surface p-5">
      <h2 className="font-display text-2xl">{title}</h2>
      {children}
    </div>
  );
}
