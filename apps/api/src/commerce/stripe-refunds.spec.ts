import { isRefundSent, sendRefund, type OutgoingRefund } from './stripe-refunds';

const list = jest.fn();
const create = jest.fn();
jest.mock('stripe', () => ({
  __esModule: true,
  default: jest.fn(() => ({ refunds: { list, create } })),
}));

const sent = (amount: number, ledgerId?: string, status = 'succeeded') => ({
  amount,
  status,
  metadata: ledgerId ? { ledgerId } : {},
});
const stripeHas = (...refunds: object[]) => list.mockResolvedValue({ data: refunds });
const outgoing = (fields: Partial<OutgoingRefund> = {}): OutgoingRefund => ({
  paymentIntent: 'pi_1',
  entryId: 'entry-new',
  amountMinor: 300,
  recordedMinor: 0,
  pendingIds: [],
  mayStart: async () => true,
  ...fields,
});
const createdAmounts = () => create.mock.calls.map(([request]) => request.amount);

beforeEach(() => {
  list.mockReset();
  create.mockReset().mockResolvedValue({});
});

describe('sendRefund', () => {
  it('sends the amount, tagged with its ledger entry', async () => {
    stripeHas();

    await sendRefund('sk_test_spec', outgoing());

    expect(create).toHaveBeenCalledWith(
      { payment_intent: 'pi_1', amount: 300, metadata: { ledgerId: 'entry-new' } },
      { idempotencyKey: expect.any(String) },
    );
  });

  it('sends nothing for an entry Stripe already has, and sends again after a failed one', async () => {
    stripeHas(sent(300, 'entry-new'));
    await sendRefund('sk_test_spec', outgoing());
    expect(create).not.toHaveBeenCalled();

    stripeHas(sent(300, 'entry-new', 'failed'));
    await sendRefund('sk_test_spec', outgoing());
    expect(createdAmounts()).toEqual([300]);
  });

  it('is not reduced by another refund still on its way, or one already recorded', async () => {
    stripeHas(sent(500, 'entry-pending'), sent(100, 'entry-done'));

    await sendRefund(
      'sk_test_spec',
      outgoing({ recordedMinor: 100, pendingIds: ['entry-pending'] }),
    );

    expect(createdAmounts()).toEqual([300]);
  });

  it('counts money sent that no ledger entry claims, as from the Stripe dashboard', async () => {
    stripeHas(sent(200));

    await sendRefund('sk_test_spec', outgoing());

    expect(createdAmounts()).toEqual([100]);
  });
});

describe('isRefundSent', () => {
  it('answers from the tag, ignoring failed refunds and references that are not payments', async () => {
    stripeHas(sent(300, 'entry-1'), sent(300, 'entry-2', 'canceled'));

    expect(await isRefundSent('sk_test_spec', 'pi_1', 'entry-1')).toBe(true);
    expect(await isRefundSent('sk_test_spec', 'pi_1', 'entry-2')).toBe(false);
    expect(await isRefundSent('sk_test_spec', 'cs_session', 'entry-1')).toBe(false);
  });
});
