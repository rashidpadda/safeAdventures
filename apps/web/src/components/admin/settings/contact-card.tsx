'use client';

import type { SiteSettings } from '@safeadventures/shared';
import { field, LocalizedInput } from '../../admin-kit';
import { SettingsCard, type SettingsCardProps } from './settings-card';

export function ContactCard({ settings, onChange }: SettingsCardProps) {
  const contact = settings.contact;
  const setContact = (patch: Partial<SiteSettings['contact']>) =>
    onChange({ ...settings, contact: { ...contact, ...patch } });
  return (
    <SettingsCard title="Contact details">
      <div className="grid gap-3 md:grid-cols-3">
        <label className="text-sm font-semibold">
          Phone, as shown
          <input
            className={field}
            value={contact.phone}
            onChange={(e) => setContact({ phone: e.target.value })}
          />
        </label>
        <label className="text-sm font-semibold">
          WhatsApp number with country code
          <input
            className={field}
            value={contact.whatsapp}
            placeholder="971501234567"
            onChange={(e) => setContact({ whatsapp: e.target.value })}
          />
        </label>
        <label className="text-sm font-semibold">
          Email
          <input
            type="email"
            className={field}
            value={contact.email}
            onChange={(e) => setContact({ email: e.target.value })}
          />
        </label>
      </div>
      <LocalizedInput
        label="Address"
        value={contact.address}
        onChange={(v) => setContact({ address: v })}
      />
    </SettingsCard>
  );
}
