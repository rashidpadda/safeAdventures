/** Time left on a checkout hold. Pure, so the countdown rule is unit tested. */
export interface HoldRemaining {
  expired: boolean;
  /** Whole minutes left, rounded up so "1 minute left" shows until the last second. */
  minutes: number;
  /** Seconds within the current minute, for a "mm:ss" display. */
  seconds: number;
  totalSeconds: number;
}

export function holdRemaining(
  expiresAt: string | Date | null | undefined,
  now: Date,
): HoldRemaining {
  const end = expiresAt ? new Date(expiresAt).getTime() : NaN;
  if (!Number.isFinite(end)) return { expired: true, minutes: 0, seconds: 0, totalSeconds: 0 };
  const totalSeconds = Math.max(0, Math.ceil((end - now.getTime()) / 1000));
  return {
    expired: totalSeconds === 0,
    minutes: Math.ceil(totalSeconds / 60),
    seconds: totalSeconds % 60,
    totalSeconds,
  };
}
