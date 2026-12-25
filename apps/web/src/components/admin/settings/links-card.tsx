'use client';

import {
  REVIEW_PLATFORMS,
  SOCIAL_NETWORKS,
  type ReviewPlatform,
  type SocialNetwork,
} from '@safeadventures/shared';
import { field } from '../../admin-kit';
import { SettingsCard, type SettingsCardProps } from './settings-card';

const REVIEW_LABELS: Record<ReviewPlatform, string> = {
  google: 'Google reviews page',
  tripadvisor: 'Tripadvisor page',
  getyourguide: 'GetYourGuide page',
};
const SOCIAL_LABELS: Record<SocialNetwork, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
};

export function LinksCard({ settings, onChange }: SettingsCardProps) {
  return (
    <SettingsCard title="Review and social links">
      <p className="text-sm text-ink-muted">
        Full https:// links. Review links show on the home page reviews section; leave one empty to
        show “Link coming soon”. Social links appear in the footer when set.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        {REVIEW_PLATFORMS.map((key) => (
          <label key={key} className="text-sm font-semibold">
            {REVIEW_LABELS[key]}
            <input
              type="url"
              className={field}
              placeholder="https://"
              value={settings.reviewLinks[key]}
              onChange={(e) =>
                onChange({
                  ...settings,
                  reviewLinks: { ...settings.reviewLinks, [key]: e.target.value },
                })
              }
            />
          </label>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {SOCIAL_NETWORKS.map((key) => (
          <label key={key} className="text-sm font-semibold">
            {SOCIAL_LABELS[key]}
            <input
              type="url"
              className={field}
              placeholder="https://"
              value={settings.social[key]}
              onChange={(e) =>
                onChange({
                  ...settings,
                  social: { ...settings.social, [key]: e.target.value },
                })
              }
            />
          </label>
        ))}
      </div>
    </SettingsCard>
  );
}
