import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AccessGate } from '@/components/admin/shell/access-gate';
import { AdminFrame } from '@/components/admin/shell/admin-frame';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AccessGate>
      <AdminFrame>{children}</AdminFrame>
    </AccessGate>
  );
}
