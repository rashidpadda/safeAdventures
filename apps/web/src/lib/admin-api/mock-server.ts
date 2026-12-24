/** What every mock data client is built from: a slow, fallible "server" over rows in memory. */
import { failed, succeeded, type ClientResult } from './client-result.ts';
import { readMockScenario, type MockScenario } from './mock-scenario.ts';

export interface MockOptions {
  now?: () => Date;
  delayMs?: number;
  scenario?: () => MockScenario;
}

export function createMockServer<Row extends { id: string }>(
  rows: Row[],
  { delayMs = 250, scenario = readMockScenario }: MockOptions,
) {
  const visible = (): readonly Row[] => (scenario() === 'empty' ? [] : rows);

  /** Waits like a network would, and honours a forced state. */
  async function answer<Data>(work: () => ClientResult<Data>): Promise<ClientResult<Data>> {
    const state = scenario();
    if (state === 'loading') return new Promise(() => undefined);
    await new Promise((done) => setTimeout(done, delayMs));
    if (state === 'error') return failed('unknown');
    if (state === 'forbidden') return failed('forbidden');
    return work();
  }

  /** Runs `work` on one row and keeps the row it returns. Null from `work` refuses the change. */
  function onRow<Data>(
    id: string,
    work: (row: Row) => { row: Row; data: Data } | null,
  ): ClientResult<Data> {
    const index = visible().findIndex((row) => row.id === id);
    const row = rows[index];
    if (!row) return failed('notFound');
    const result = work(row);
    if (!result) return failed('refused');
    rows[index] = result.row;
    return succeeded(result.data);
  }

  return { visible, answer, onRow };
}
