/** What every mock data client is built from: a slow, fallible "server" over rows in memory. */
import { failed, refused, succeeded, type ClientResult } from './client-result.ts';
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
  async function answer<Data, Reason extends string = never>(
    work: () => ClientResult<Data, Reason>,
  ): Promise<ClientResult<Data, Reason>> {
    const state = scenario();
    if (state === 'loading') return new Promise(() => undefined);
    await new Promise((done) => setTimeout(done, delayMs));
    if (state === 'error') return failed('unknown');
    if (state === 'forbidden') return failed('forbidden');
    if (state === 'signedOut') return failed('signedOut');
    return work();
  }

  /** Runs `work` on one row and keeps the row it returns, unless it says why it refuses. */
  function onRow<Data, Reason extends string = never>(
    id: string,
    work: (row: Row) => { row: Row; data: Data } | { refused: Reason },
  ): ClientResult<Data, Reason> {
    const index = visible().findIndex((row) => row.id === id);
    const row = rows[index];
    if (!row) return failed('notFound');
    const result = work(row);
    if ('refused' in result) return refused(result.refused);
    rows[index] = result.row;
    return succeeded(result.data);
  }

  /** For data kept outside `rows`, which must honour the forced empty state too. */
  const isEmpty = () => scenario() === 'empty';

  const isEditedElsewhere = () => scenario() === 'changedElsewhere';

  return { visible, isEmpty, isEditedElsewhere, answer, onRow };
}
