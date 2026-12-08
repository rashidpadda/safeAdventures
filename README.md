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

Click-through cases for every flow, including admin on `/admin`, are in [docs/TEST_CASES.md](docs/TEST_CASES.md).

## Assumptions

- Display currencies are indicative. Checkout charges AED.
- Prices on the site include 5% UAE VAT.
- Infants do not take a seat. Private and VIP options hold one vehicle.
- A booking needs at least one adult.
- Google and Apple sign-in wait for client IDs.
- Admin is `/admin` inside the web app.
- Pass redemption, supplier APIs, R2 uploads, and the trade portal are not in this slice. See `docs/PROJECT_SPEC.md`.
