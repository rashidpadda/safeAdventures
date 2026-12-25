# safeAdventures

UAE tours and attractions booking platform. English and Arabic, with prices stored in fils and charged in AED.

## Run locally

```bash
cp .env.example .env
pnpm install
pnpm dev
```

- Storefront: http://localhost:3000/en
- API docs: http://localhost:4000/docs
- Arabic: http://localhost:3000/ar

`MONGO_MEMORY=true` starts an in-memory MongoDB replica set, so Docker is optional. The first API boot downloads that binary. Set `MONGO_MEMORY=false` and run `docker compose up -d` when you want a database that survives restarts. Mailhog is on port 8025 when Docker is up. If SMTP is down, confirmation emails are written to `apps/api/storage/outbox`.

Local admin (seeded): `admin@safeadventures.test` / `SafeAdmin!2026`

Promo code: `WELCOME10` (10% off from AED 200).

Checkout uses a dev payment adapter when `STRIPE_SECRET_KEY` is empty. That adapter cannot mark orders paid in production. Add Stripe test keys to charge cards. Telr is an adapter stub and will not charge.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Browser tests (Playwright, five viewports, English and Arabic):

```bash
pnpm --filter @safeadventures/web e2e:install   # once, or set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
pnpm --filter @safeadventures/web e2e           # without the API
E2E_API=1 pnpm --filter @safeadventures/web e2e # also the @api tests (API on port 4000, THROTTLE_LIMIT=10000)
```

## Feature flags

| Flag                                                     | Default | Effect                                                                                           |
| -------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_CART_UPSELLS=true` (web, build time)        | off     | shows the cart upsell row                                                                        |
| `NEXT_PUBLIC_TRADE_LOGIN_ENABLED=true` (web, build time) | off     | shows the Partner log in button, the Already a partner card and `/trade/login` (otherwise a 404) |
| `ORDER_EMAIL_SENT` (`apps/web/src/content/desert.ts`)    | `false` | the order page promises an email only when `true`                                                |
| `THROTTLE_LIMIT` (API)                                   | `180`   | requests per minute per client; `.env.example` raises it to `10000` for e2e and dev only         |

The full list, with every placeholder and open owner question, is in [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md).

Click-through cases for every flow, including admin on `/admin`, are in [docs/TEST_CASES.md](docs/TEST_CASES.md).

## Assumptions

- Display currencies are indicative. Checkout charges AED.
- Prices on the site include 5% UAE VAT.
- Infants do not take a seat. Private and VIP options hold one vehicle.
- A booking needs at least one adult.
- Google and Apple sign-in wait for client IDs.
- Admin is `/admin` inside the web app.
- Pass redemption, supplier APIs, R2 uploads, and the trade portal are not in this slice. See `docs/PROJECT_SPEC.md`.
