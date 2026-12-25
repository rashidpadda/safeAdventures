import { Throttle } from '@nestjs/throttler';

const MINUTE_MS = 60_000;
/** The ordinary limit in production. `THROTTLE_LIMIT` is raised only for e2e and development. */
const ORDINARY_LIMIT = 180;

/**
 * The strict figure as it applies here. In production it is fixed; elsewhere it rises in step with
 * `THROTTLE_LIMIT`, so a test run that lifts the ordinary limit is not stopped at this one.
 */
export function strictLimit(perMinute: number, env: Record<string, string | undefined>): number {
  if (env.NODE_ENV === 'production') return perMinute;
  const ordinary = Number(env.THROTTLE_LIMIT ?? ORDINARY_LIMIT);
  return Math.ceil((perMinute * ordinary) / ORDINARY_LIMIT);
}

/** A lower limit for a route worth abusing. */
export const StrictLimit = (perMinute: number) =>
  Throttle({
    // Read per request: the env is loaded after this module is.
    default: { ttl: MINUTE_MS, limit: () => strictLimit(perMinute, process.env) },
  });
