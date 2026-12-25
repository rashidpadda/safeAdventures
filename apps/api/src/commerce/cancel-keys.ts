/** The ledger keys of a booking's cancel: everything it returns is found under one prefix. */
export const cancelKeys = (orderId: string) => `cancel:${orderId}:`;
// With what had already gone, so topping up by the same sum again is not taken for a repeat.
export const cancelKey = (orderId: string, amountMinor: number, alreadySent: number) =>
  `${cancelKeys(orderId)}${alreadySent ? `${alreadySent}+` : ''}${amountMinor}`;
