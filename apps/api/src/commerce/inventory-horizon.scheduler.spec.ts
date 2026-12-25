import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { validateEnv } from '../config/env';
import { InventoryHorizonScheduler } from './inventory-horizon.scheduler';
import type { InventoryHorizonService } from './inventory-horizon.service';

const HOUR_MS = 60 * 60 * 1000;
const NOW = new Date('2027-03-01T10:00:00Z');

const ensureCurrent = jest.fn<Promise<void>, [Date, number]>();
let scheduler: InventoryHorizonScheduler;

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  ensureCurrent.mockReset().mockResolvedValue();
  scheduler = new InventoryHorizonScheduler(
    { ensureCurrent } as unknown as InventoryHorizonService,
    new ConfigService({ BOOKING_HORIZON_DAYS: 90 }),
  );
});

afterEach(() => {
  scheduler.onModuleDestroy();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('inventory horizon scheduler', () => {
  it('fills on boot with the configured horizon', () => {
    scheduler.onApplicationBootstrap();

    expect(ensureCurrent.mock.calls).toEqual([[NOW, 90]]);
  });

  it('does not hold up boot while the fill runs', () => {
    ensureCurrent.mockReturnValue(new Promise(() => undefined));

    expect(scheduler.onApplicationBootstrap()).toBeUndefined();
  });

  it('fills again on a timer, with the time of that run', async () => {
    scheduler.onApplicationBootstrap();

    await jest.advanceTimersByTimeAsync(HOUR_MS);

    expect(ensureCurrent).toHaveBeenLastCalledWith(new Date(NOW.getTime() + HOUR_MS), 90);
    expect(ensureCurrent).toHaveBeenCalledTimes(2);
  });

  it('stops the timer when the app closes', async () => {
    scheduler.onApplicationBootstrap();

    scheduler.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(3 * HOUR_MS);

    expect(ensureCurrent).toHaveBeenCalledTimes(1);
  });

  it('logs a failed fill and carries on', async () => {
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    ensureCurrent.mockRejectedValueOnce(new Error('database away'));

    scheduler.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(HOUR_MS);

    expect(logged).toHaveBeenCalledWith(expect.stringContaining('database away'));
    expect(ensureCurrent).toHaveBeenCalledTimes(2);
  });
});

describe('BOOKING_HORIZON_DAYS', () => {
  const horizonOf = (value?: string) =>
    validateEnv({ BOOKING_HORIZON_DAYS: value }).BOOKING_HORIZON_DAYS;

  it('defaults to 60 and accepts 1 to 365', () => {
    expect([horizonOf(), horizonOf('1'), horizonOf('365')]).toEqual([60, 1, 365]);
  });

  it.each(['0', '-1', '1.5', '366', 'sixty', ''])('refuses %p', (value) => {
    expect(() => horizonOf(value)).toThrow();
  });
});
