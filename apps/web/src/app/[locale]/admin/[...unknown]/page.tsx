import { notFound } from 'next/navigation';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { ADMIN_MODULES } from '@/lib/admin-api/registry';

/**
 * Catches admin addresses with no route of their own. A module that is planned but not built says
 * it is not available; anything else is "not found", inside the admin shell.
 */
export default async function Page({ params }: { params: Promise<{ unknown: string[] }> }) {
  const [first, ...rest] = (await params).unknown;
  const isPlanned = rest.length === 0 && ADMIN_MODULES.some((adminModule) => adminModule === first);
  if (isPlanned) return <StatePanel kind="unavailable" />;
  notFound();
}
