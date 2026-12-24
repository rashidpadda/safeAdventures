'use client';

import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource, type ModuleSource } from '@/lib/admin-api/registry';
import { SiteSettingsForm } from '../site-settings-form';
import { SettingsScreen } from './settings-screen';

function screenFor(source: ModuleSource) {
  switch (source) {
    case 'mock':
    case 'live':
      return <SettingsScreen />;
    case 'legacy':
      return <SiteSettingsForm />;
    case 'unavailable':
      return <StatePanel kind="unavailable" />;
    default: {
      const never: never = source;
      return never;
    }
  }
}

/** `/admin/settings`: the registry decides between the new screen and the old form. */
export function SettingsRoute() {
  return screenFor(moduleSource('settings'));
}
