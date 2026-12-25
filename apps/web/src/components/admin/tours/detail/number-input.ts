/** A number box holds "nothing typed" as NaN, which the contract refuses with a message. */
export const boxValue = (value: number | undefined) =>
  value === undefined || Number.isNaN(value) ? '' : value;
export const typedNumber = (typed: string) => (typed === '' ? Number.NaN : Number(typed));
