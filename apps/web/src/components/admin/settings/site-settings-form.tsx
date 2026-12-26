'use client';

/** The "Site and sections" screen, moved from the old console; restyled in its Phase 2 task. */
import type { SiteSettings } from '@safeadventures/shared';
import { useEffect, useState } from 'react';
import { websiteOnly } from '@/lib/website-only';
import { api, Status } from '../../admin-kit';
import { Button } from '../../ui/button';
import { AnnouncementCard } from './announcement-card';
import { ContactCard } from './contact-card';
import { HeroCard } from './hero-card';
import { HomeSectionsCard } from './home-sections-card';
import { LinksCard } from './links-card';

export function SiteSettingsForm() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    void api<SiteSettings>('/admin/site').then(setSettings);
  }, []);
  if (!settings) return null;

  async function save() {
    if (!settings) return;
    try {
      setSettings(await api<SiteSettings>('/admin/site', 'PUT', websiteOnly(settings)));
      setMessage({ ok: true, text: 'Site settings saved.' });
    } catch (error) {
      setMessage({ ok: false, text: (error as Error).message });
    }
  }

  const cardProps = { settings, onChange: setSettings };
  return (
    <section aria-labelledby="site-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="site-heading" className="font-display text-4xl">
          Site and sections
        </h1>
        <Button variant="cta" onClick={() => void save()}>
          Save site settings
        </Button>
      </div>
      <Status message={message} />
      <ContactCard {...cardProps} />
      <AnnouncementCard {...cardProps} />
      <HeroCard {...cardProps} />
      <LinksCard {...cardProps} />
      <HomeSectionsCard {...cardProps} />
      <div className="flex justify-end">
        <Button variant="cta" onClick={() => void save()}>
          Save site settings
        </Button>
      </div>
    </section>
  );
}
