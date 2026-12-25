/** Rules the server enforces on every new password (auth.service `assertPassword`). */
export const PASSWORD_MIN = 8;
/** From this length on, a password that also passes the rules counts as "good". */
export const PASSWORD_GOOD = 12;

export interface PasswordChecks {
  /** At least `PASSWORD_MIN` characters. */
  length: boolean;
  /** Has a letter and a digit. */
  mix: boolean;
}

export function passwordChecks(password: string): PasswordChecks {
  return {
    length: password.length >= PASSWORD_MIN,
    mix: /[A-Za-z]/.test(password) && /\d/.test(password),
  };
}

/** True when the server would accept the password. */
export function passwordAccepted(password: string): boolean {
  const checks = passwordChecks(password);
  return checks.length && checks.mix;
}

export type StrengthLevel = 0 | 1 | 2 | 3 | 4;
export type StrengthLabel = 'empty' | 'short' | 'weak' | 'ok' | 'good';

/**
 * Strength for the four-segment bar: 0 empty, 1 too short, 2 meets one rule, 3 accepted by the
 * server, 4 accepted and `PASSWORD_GOOD` characters or more. It never decides whether the form
 * can be sent; the server rule does.
 */
export function passwordStrength(password: string): { level: StrengthLevel; label: StrengthLabel } {
  if (password.length === 0) return { level: 0, label: 'empty' };
  const checks = passwordChecks(password);
  if (!checks.length && !checks.mix) return { level: 1, label: 'short' };
  if (!checks.length || !checks.mix) return { level: 2, label: 'weak' };
  if (password.length >= PASSWORD_GOOD) return { level: 4, label: 'good' };
  return { level: 3, label: 'ok' };
}

/** The live checklist of the reset form. `match` is true only for a non-empty identical repeat. */
export function resetChecklist(password: string, repeat: string) {
  const checks = passwordChecks(password);
  return {
    length: checks.length,
    mix: checks.mix,
    match: password.length > 0 && password === repeat,
  };
}
