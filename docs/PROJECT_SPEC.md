# safeAdventures — project spec

Reference structure: a UAE tours and attractions booking platform (feature set modelled on a typical inbound-tourism storefront, not its content). Brand: **safeAdventures**. Stack: Next.js, NestJS, MongoDB.

Tagline: “Adventure, done safely.”

## How to build

1. This file is the source of truth.
2. `.cursor/rules/project.mdc` is always applied.
3. Build phase by phase. Review, run, and commit after each working slice.
4. Do not regenerate the whole site in one unreviewed pass.

## Stack

- Monorepo: pnpm + Turborepo
- `apps/web`: Next.js 15 App Router, TypeScript strict, Tailwind, shadcn-style UI, next-intl (`en`, `ar` + RTL), TanStack Query, React Hook Form + Zod
- `apps/api`: NestJS 10+, TypeScript strict, Mongoose, class-validator, Swagger, BullMQ + Redis, Pino
- `packages/shared`: Zod schemas, types, money, pricing, availability, seed catalog
- `packages/emails`: React Email templates
- Auth: JWT access + refresh in httpOnly cookies. Roles: customer, admin, partner
- Payments: adapter interface. Stripe first. Telr stub second. Dev adapter for local bookings when Stripe keys are empty
- Storage: local voucher PDFs now; Cloudflare R2 later
- Email: React Email HTML via SMTP (Mailhog) with an outbox file when SMTP is down

## Rules that always hold

1. Money is integer minor units plus a currency code. No float money.
2. Base currency is AED. Display conversion uses a cached indicative rate table. Checkout charges AED until a settlement FX feed exists.
3. Every API endpoint has a validated DTO, Swagger metadata, and unit coverage of the service logic (pure engines live in `packages/shared` and are tested there).
4. The server recomputes price, availability, and totals at checkout. Client prices are display-only.
5. Inventory changes use a MongoDB transaction. A 15-minute hold is written to `inventory_holds`. Availability is `capacity - booked - active holds`.
6. Secrets live in `.env`. `.env.example` is committed. Production rejects default secrets and the in-memory database.
7. User-facing web copy goes through next-intl. Product copy is stored as `{ en, ar }`.
8. Original copy and original artwork only. No third-party logos, awards, or attraction trademarks.
9. Terracotta is the action and accent colour: primary buttons, links and small kickers. Amber is for badges and icons, never small text. Hex values live in CSS variables and `packages/shared` brand tokens, not in components.
10. Prices shown to guests are VAT-inclusive. Receipts extract UAE VAT at 5%.

## Sitemap

Header: wordmark, category mega-menu, currency, language, Find my booking, WhatsApp, wishlist, cart, log in / account.

Categories: Desert Safaris, Desert Experiences, Dune Buggies, School Trips, Entry Tickets, Passes, Sports Events, City Tours, Cruise and Boat, Waterparks, Transfers.

Pages: home, category listing, product detail, cart, checkout, confirmation, find booking, account, auth, blog, why us, trade partner application, groups and events, contact, legal, wishlist, admin, 404.

Home sections: announcement, hero, category tiles, featured desert, featured attractions, two promos, featured city tours, loyalty banner (off), social gallery, newsletter, footer.

## Product detail

Gallery art, title, location, duration, rating, badges, option picker (variant, date, slot, pax, add-ons), live quote, overview, highlights, itinerary, inclusions, exclusions, what to bring, important information, meeting point and map, cancellation, FAQs, safety standards, related products, JSON-LD.

Sticky booking card on desktop. Sticky Book now bar on mobile.

## Booking rules

- At least one adult on every booking.
- Infants do not take a seat and are free when the infant price is 0.
- Private / VIP variants with a `vehicle` price are charged once per vehicle.
- Add-ons with `perPax` multiply by adults + children.
- Holds start when checkout starts, not when an item is added to the cart.
- Webhook or dev-confirm is the source of truth for payment. The browser redirect is not.
- Guest checkout and account checkout both work.
- Cancellation follows the product policy (free until X hours, partial, or non-refundable).

## Data model

Collections follow the master brief: users, categories, cities, products, product_variants, price_rules (embedded on variants), addons, inventory, inventory_holds, carts, orders, payments, vouchers, promo_codes, reviews (phase 5), blog_posts, partners, newsletter_subscribers, contact_messages, audit_logs.

`inventory.date` is a `YYYY-MM-DD` string in Gulf Standard Time so slots do not drift across time zones.

## API

Global prefix `/v1`. Swagger at `/docs`.

Key routes: catalog list and detail, availability, `POST /pricing/quote`, cart CRUD, `POST /checkout/start`, `POST /payments/webhook/:provider`, `POST /payments/dev/confirm` (non-production), order lookup and cancel, auth, `/me`, blog, search, newsletter, contact, partner apply, admin summary and orders.

## Decisions

1. Logo: text wordmark until an SVG is provided. Domain in sample copy is `safeadventures.ae` and is not a live purchase.
2. First production gateway: Stripe. Telr is an adapter stub that refuses to charge. Local demo uses the dev adapter when `STRIPE_SECRET_KEY` is empty.
3. Inventory at launch is manual (seeded, later edited in admin). No supplier APIs.
4. Launch cities: Dubai, Abu Dhabi, Al Ain, Sharjah. Sample catalog covers every top-level category except passes, which have a teaser until the pass builder ships.
5. Pay-at-venue is not offered in checkout yet. The order model can gain the flag later.
6. Languages at launch: English and Arabic.
7. Admin is a guarded route group in `apps/web` (`/admin`), not a third Next.js app yet.
8. Hosting is local. `docker compose` provides MongoDB 7 (replica set), Redis, and Mailhog. Without Docker, `MONGO_MEMORY=true` starts an in-memory replica set. Redis stays off unless `REDIS_ENABLED=true`, and the hold sweeper runs in-process.
9. Checkout charges AED. The currency switcher converts display prices with the indicative table in `packages/shared`.
10. Google and Apple sign-in wait for client IDs. Email and password work now.
11. Sample legal pages are starter copy and must be reviewed by UAE counsel before a public launch.
12. Display prices are VAT-inclusive.
13. New design system (storefront redesign, Phase 1): ink, ivory, peach, terracotta and WhatsApp tokens as CSS variables in `apps/web/src/app/globals.css`, Plus Jakarta Sans and IBM Plex Sans Arabic, logical (RTL-safe) utilities, 44 px tap targets and 16 px inputs. The terracotta and success tokens are darker than the boards (`#bf5322`, `#a94a1b`, `#0c6446`) so white text on them passes 4.5:1. The owner decided to keep these tokens (Q15, see `docs/RELEASE_CHECKLIST.md`); rule 9 above was rewritten to match the approved redesign. The admin keeps the legacy token names listed in `docs/PHASE2_NOTES.md`.

## Phase status

Done in this build:

- Phase 0 foundation: workspaces, Docker Compose, env validation, design tokens, fonts, lint, format, commit hooks, CI workflow
- Phase 1 catalog and storefront: schemas, seed (12 original products), home, listing, product page, JSON-LD, English and Arabic with RTL
- Phase 2 pricing, availability, cart, and unit tests for money, quotes, cutoffs, and sold-out slots
- Phase 3 guest and account checkout, JWT cookies, dev payment adapter, Stripe adapter shell, idempotent finalisation, voucher PDF and QR, confirmation email, find booking, account bookings
- A thin admin: today’s bookings, revenue, order list, cancel/refund, audit log

Still to build:

- Phase 4 full product CRUD, media upload to R2, inventory calendar UI, promo admin, CMS blocks, blog editor
- Phase 5 passes, reviews, live FX, promo UX polish beyond the seed code, Telr live charges, Apple Pay / Google Pay, BullMQ reminder emails, wishlist merge is implemented; pass redemption is not
- Phase 6 trade-partner portal and invoices, Sentry, load test, production deploy, Playwright end-to-end against Stripe test mode

## Local run

See the root `README.md`.
