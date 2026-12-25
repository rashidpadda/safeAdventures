/** D7: Stripe's own signature check, unmocked. A bad signature is the sender's fault, not ours. */
import Stripe from 'stripe';
import { TestApp, startApp } from './harness';

jest.setTimeout(120_000);

const SECRET = 'whsec_spec_secret';

let t: TestApp;

beforeAll(async () => {
  t = await startApp({ STRIPE_SECRET_KEY: 'sk_test_spec', STRIPE_WEBHOOK_SECRET: SECRET });
});

afterAll(async () => {
  await t?.close();
});

const event = JSON.stringify({ id: 'evt_spec', type: 'customer.created', data: { object: {} } });
const signedWith = (secret: string, payload = event) =>
  new Stripe('sk_test_spec').webhooks.generateTestHeaderString({ payload, secret });

async function deliver(signature: string, payload = event) {
  const response = await fetch(`${t.base}/payments/webhook/stripe`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': signature },
    body: payload,
  });
  return { status: response.status, body: await response.json() };
}

describe('Stripe webhook signature', () => {
  it('accepts a correctly signed event', async () => {
    expect(await deliver(signedWith(SECRET))).toEqual({ status: 200, body: { received: true } });
  });

  it.each([
    ['signed with another secret', () => signedWith('whsec_someone_else'), event],
    ['that is not a signature', () => 'nonsense', event],
    ['of a different body', () => signedWith(SECRET), event.replace('evt_spec', 'evt_forged')],
  ])('answers 400 to a signature %s', async (_case, signature, payload) => {
    const reply = await deliver(signature(), payload);

    expect(reply.status).toBe(400);
    expect(reply.body).toMatchObject({ code: 'SIGNATURE', message: 'SIGNATURE' });
  });
});
