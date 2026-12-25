import { priceLinesOf } from './price-lines';

const line = (code: string, qty: number, unitMinor: number) => ({
  code,
  qty,
  unitMinor,
  totalMinor: qty * unitMinor,
});

describe('priceLinesOf', () => {
  it('writes each quote line with a label people can read', () => {
    const lines = priceLinesOf(
      [line('adult', 2, 100), line('child', 1, 50), line('infant', 1, 0)],
      [],
    );

    expect(lines).toEqual([
      { label: 'Adult', quantity: 2, unitMinor: 100, totalMinor: 200 },
      { label: 'Child', quantity: 1, unitMinor: 50, totalMinor: 50 },
      { label: 'Infant', quantity: 1, unitMinor: 0, totalMinor: 0 },
    ]);
  });

  it('names a vehicle, and an extra by its name at the time', () => {
    const extras = [{ _id: 'a1', name: { en: 'Quad bike', ar: 'x' } }];

    const lines = priceLinesOf([line('vehicle', 1, 900), line('addon:a1', 2, 150)], extras);

    expect(lines.map((item) => item.label)).toEqual(['Vehicle', 'Quad bike']);
  });

  it('refuses a code it has no label for, rather than showing the code to anyone', () => {
    expect(() => priceLinesOf([line('mystery', 1, 1)], [])).toThrow('mystery');
  });
});
