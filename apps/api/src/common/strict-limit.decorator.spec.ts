import { strictLimit } from './strict-limit.decorator';

describe('strict limit', () => {
  const at = (NODE_ENV: string, THROTTLE_LIMIT?: string) =>
    strictLimit(10, { NODE_ENV, THROTTLE_LIMIT });

  it('is the figure itself in production, whatever the ordinary limit is set to', () => {
    expect([at('production'), at('production', '10000'), at('production', '1')]).toEqual([
      10, 10, 10,
    ]);
  });

  it('rises with a raised ordinary limit elsewhere, so test runs are not stopped', () => {
    expect([at('development', '10000'), at('test', '180'), at('test')]).toEqual([556, 10, 10]);
  });
});
