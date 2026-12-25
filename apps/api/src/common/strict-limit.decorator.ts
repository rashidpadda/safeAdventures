import { Throttle } from '@nestjs/throttler';

const MINUTE_MS = 60_000;
/** The ordinary limit in production. `THROTTLE_LIMIT` is raised only for e2e and development. */
const ORDINARY_LIMIT = 180;

/**
 * A lower limit for a route worth abusing. It rises in step with `THROTTLE_LIMIT`, so a test run
 * that lifts the ordinary limit is not stopped at this one.
 */
export const StrictLimit = (perMinute: number) =>
  Throttle({
    default: {
      ttl: MINUTE_MS,
      // Read per request: the env is loaded after this module is.
      limit: () => {
        const ordinary = Number(process.env.THROTTLE_LIMIT ?? ORDINARY_LIMIT);
        return Math.ceil((perMinute * ordinary) / ORDINARY_LIMIT);
      },
    },
  });
