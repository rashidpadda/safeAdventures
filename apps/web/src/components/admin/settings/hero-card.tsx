'use client';

import { LocalizedInput } from '../../admin-kit';
import { SettingsCard, type SettingsCardProps } from './settings-card';

export function HeroCard({ settings, onChange }: SettingsCardProps) {
  return (
    <SettingsCard title="Home page hero">
      <p className="text-sm text-ink-muted">Leave a field empty to use the built-in wording.</p>
      {(
        [
          ['title', 'Title'],
          ['body', 'Text under the title'],
        ] as const
      ).map(([key, label]) => (
        <LocalizedInput
          key={key}
          label={label}
          multiline={key === 'body'}
          value={settings.hero[key]}
          onChange={(v) => onChange({ ...settings, hero: { ...settings.hero, [key]: v } })}
        />
      ))}
    </SettingsCard>
  );
}
