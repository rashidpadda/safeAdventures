/**
 * Lets e2e (and a developer) put every mock client into a state that is hard to reach:
 * `localStorage.setItem('sa_mock_state', 'error')`.
 */
export const MOCK_SCENARIOS = [
  'normal',
  'loading',
  'empty',
  'error',
  'forbidden',
  'signedOut',
  /** Someone else changes a record just before this person's change to it arrives. */
  'changedElsewhere',
] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

export const MOCK_STATE_KEY = 'sa_mock_state';

export function readMockScenario(): MockScenario {
  if (typeof localStorage === 'undefined') return 'normal';
  const stored = localStorage.getItem(MOCK_STATE_KEY);
  return MOCK_SCENARIOS.find((scenario) => scenario === stored) ?? 'normal';
}
