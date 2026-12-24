'use client';

import { HOME_SECTIONS, type HomeSection } from '@safeadventures/shared';
import { SettingsCard, type SettingsCardProps } from './settings-card';

const SECTION_LABELS: Record<HomeSection, string> = {
  intro: 'Intro and why ride with us',
  adventures: 'Choose your thrill (all adventures)',
  packages: 'Safari packages',
  timeline: 'Hour-by-hour timeline',
  showcase: 'Video reel',
  gallery: 'Photo gallery',
  safety: 'Safety and trust',
  testimonials: 'Review platform links',
  faq: 'Questions',
  cta: 'Booking banner and quick form',
};

export function HomeSectionsCard({ settings, onChange }: SettingsCardProps) {
  return (
    <SettingsCard title="Home page sections">
      <p className="text-sm text-ink-muted">Untick a section to hide it from the home page.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {HOME_SECTIONS.map((key) => (
          <label key={key} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={settings.sections[key]}
              onChange={(e) =>
                onChange({
                  ...settings,
                  sections: { ...settings.sections, [key]: e.target.checked },
                })
              }
            />
            {SECTION_LABELS[key]}
          </label>
        ))}
      </div>
    </SettingsCard>
  );
}
