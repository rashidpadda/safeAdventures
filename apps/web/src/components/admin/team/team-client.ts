import { moduleSource } from '@/lib/admin-api/registry';
import type { TeamClient } from '@/lib/admin-api/team/client';
import { loadTeamClient } from '@/lib/admin-api/team/load-client';

/** The client behind the team screen. It only renders when the registry gives it one. */
export function teamClient(): Promise<TeamClient> {
  const client = loadTeamClient(moduleSource('team'));
  if (!client) throw new Error('The team was opened without a data client.');
  return client;
}
