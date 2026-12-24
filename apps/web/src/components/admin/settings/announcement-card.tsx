'use client';

import { LocalizedInput } from '../../admin-kit';
import { SettingsCard, type SettingsCardProps } from './settings-card';

export function AnnouncementCard({ settings, onChange }: SettingsCardProps) {
  return (
    <SettingsCard title="Announcement bar">
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          checked={settings.announcement.enabled}
          onChange={(e) =>
            onChange({
              ...settings,
              announcement: { ...settings.announcement, enabled: e.target.checked },
            })
          }
        />
        Show the announcement bar
      </label>
      <LocalizedInput
        label="Text"
        placeholder="Leave empty to use the built-in wording"
        value={settings.announcement.text}
        onChange={(v) =>
          onChange({ ...settings, announcement: { ...settings.announcement, text: v } })
        }
      />
    </SettingsCard>
  );
}
