import { customerKey } from './customer-key';

export interface OrderFacts {
  firstTripDate: string;
  lastTripDate: string;
  customerKey: string;
}

/** What is derived from an order and stored on it, so it can be filtered, sorted and grouped. */
export function orderFactsOf(
  items: readonly { date: string }[],
  email: string,
  customerIdSecret: string,
): OrderFacts {
  // YYYY-MM-DD sorts as text.
  const dates = items.map((item) => item.date).sort();
  return {
    firstTripDate: dates[0],
    lastTripDate: dates[dates.length - 1],
    customerKey: customerKey(email, customerIdSecret),
  };
}
