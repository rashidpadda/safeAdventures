/** The version a changed record gets: now, and always later than the one it replaces. */
export function nextVersion(previous?: string): string {
  const after = previous ? Date.parse(previous) + 1 : 0;
  return new Date(Math.max(Date.now(), after)).toISOString();
}
