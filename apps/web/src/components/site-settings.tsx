'use client';

import type { PublicSiteSettings } from '@safeadventures/shared';
import { createContext, useContext } from 'react';

const SiteSettingsContext = createContext<PublicSiteSettings | null>(null);

/** Makes the admin-edited site settings available to client components. */
export function SiteSettingsProvider({
  value,
  children,
}: {
  value: PublicSiteSettings;
  children: React.ReactNode;
}) {
  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
}

export function useSiteSettings(): PublicSiteSettings {
  const value = useContext(SiteSettingsContext);
  if (!value) throw new Error('useSiteSettings needs SiteSettingsProvider');
  return value;
}

export function whatsappHref(settings: PublicSiteSettings, message?: string): string {
  const base = `https://wa.me/${settings.contact.whatsapp}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** WhatsApp link that always uses the number set in the admin. */
export function WhatsAppLink({
  message,
  className,
  children,
  ...rest
}: { message?: string; className?: string; children: React.ReactNode } & Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  'href'
>) {
  const settings = useSiteSettings();
  return (
    <a
      href={whatsappHref(settings, message)}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      {...rest}
    >
      {children}
    </a>
  );
}
