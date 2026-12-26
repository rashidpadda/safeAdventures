# Backend plan: admin API (Stage P)

Rules: `docs/BACKEND_STANDARDS.md`. Scope, endpoints and earlier rulings: `docs/PHASE2_PLAN.md` sections 3–6 (still binding; this file replaces its P task table). Contracts: `packages/shared/src/admin/`.

## 1. Module map

`apps/api/src/admin/`

| Module      | Endpoints (`/v1/admin/…`)           | Owns                                                                                      |
| ----------- | ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `platform`  | `me`, `audit`                       | staff guard, `@Can`, zod pipe, error filter, audit writer, pagination, transaction runner |
| `bookings`  | `orders/**`                         | order reads and staff actions                                                             |
| `refunds`   | used by bookings and payments       | refund ledger, Stripe refunds                                                             |
| `dashboard` | `dashboard`, `reports/tours`        | read-only aggregations                                                                    |
| `catalog`   | `catalog/**`, `assets`              | products, variants, add-ons, price rules                                                  |
| `team`      | `team/**`                           | staff accounts                                                                            |
| `settings`  | `site`                              | site and business settings                                                                |
| `calendar`  | `availability/**`                   | inventory                                                                                 |
| `promos`    | `promos/**`                         | promo codes and their stats                                                               |
| `payments`  | `payments/**`, `orders/:id/refunds` | payment list, export, partial refunds                                                     |
| `customers` | `customers/**`                      | customer read model                                                                       |
| `partners`  | `partners/**`                       | applications and decisions                                                                |

Legacy content routes (categories, posts) keep their code and get the new guard. Public and checkout code stays where it is; it is changed only where a task says so.

## 2. Layering and contract flow

```
request → staff guard (@Can) → ZodPipe(shared schema) → controller
        → service (rules, transaction, audit) → repository (Mongo)
        → mapper (shared type) → response
```

One schema per shape in `packages/shared`: the API parses input with it, the web's `http` client parses the answer with it, the API spec asserts it strictly. Each module's web `http.ts` implements the same client interface as its mock; screens do not change except to send `updatedAt` back (ADR 7).

## 3. Decisions (ADRs)

Status of all: accepted by the Tech Lead.

| #   | Decision                                                                                                                                              | Why, and what was rejected                                                                                                                                 | Cost                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1   | Controller → service → repository per domain, lint-enforced                                                                                           | Services testable without a database; queries and indexes in one place. Rejected: models in controllers (today, a 714-line file)                           | More small files                                        |
| 2   | Keep page/pageSize/total (contract and screens are built); cap `pageSize` 100 and `page` 1000; keyset only for CSV export batches                     | Screens show page numbers and totals, which keyset cannot give; volumes are small. Revisit past ~100k orders                                               | Deep pages skip rows                                    |
| 3   | Error body is today's Nest body plus `code` and `fields`                                                                                              | The storefront reads `message`, `errors`, `availability`; replacing the shape would break checkout                                                         | `message` and `code` often repeat                       |
| 4   | Refund ledger (`Refund` collection) built with bookings, not with payments                                                                            | Cancel-with-amount and the dashboard need dated refunds first. Rejected: reading Stripe or order notes                                                     | Backfill for old orders                                 |
| 5   | Our idempotency key is stored with a unique index; Stripe keys stay new per attempt, after listing Stripe's refunds                                   | Keeps the P1 ruling (a fixed Stripe key can stick on a saved 500) and still makes our API repeat-safe                                                      | One extra Stripe read                                   |
| 6   | Audit written in the same transaction as the change                                                                                                   | No change without its record, none for a refused change. Rejected: interceptor after the response                                                          | Services pass a session                                 |
| 7   | `updatedAt` is the concurrency token (the P7 and P12 ruling): responses carry it, the save sends it back, and the update filters on it                | Already stored, and one token type everywhere. Rejected: a second `version` integer, last write wins                                                       | Contract and screen change                              |
| 8   | Cut over per module: new controllers are registered, and the legacy route and screen removed, in the module's last task                               | Several new routes use legacy paths with other shapes; the old screens must work until then. Before cut-over, HTTP specs register the module in a test app | Cut-over task is the integration point                  |
| 9   | Cross-site check uses `Sec-Fetch-Site`: a write marked `cross-site` or `same-site` is refused                                                         | The web proxy deletes `Origin`, so the planned Origin check would never see it. `SameSite=Lax` stays the main defence                                      | Old browsers send no header and rely on the cookie rule |
| 10  | Admin rate limits are keyed by staff id                                                                                                               | Behind the proxy every request has the proxy's address                                                                                                     | Separate tracker                                        |
| 11  | `customerKey` = HMAC of the lower-case email, stored and indexed on orders and users                                                                  | Contract ids are opaque; hashing every email per lookup is unbounded. Secret: derived from a new `CUSTOMER_ID_SECRET` env value                            | Backfill                                                |
| 12  | A closed day is a `Closure` record (tour or all tours, date) that every read and booking path checks; a tour's own record wins over the all-tours one | Blocking inventory rows missed packages, times and tours added after closing. Rejected: blocking more rows                                                 | One more read on booking paths                          |

## 4. Transactions and concurrency

- `platform/transaction-runner.ts` is the only place a session is started (moved from `OrderStateRepository`). Repositories take the session as a parameter. No side effects inside; email and Stripe happen before or after.
- State changes are conditional updates. Existing `OrderStateRepository` stays the only writer of order state, holds and seats.
- **Money claim:** one per order (`cancellingAt` today), taken by cancel and by partial refund, so two money operations never run together.
- **Capacity:** `capacity >= booked + held + partnerHold` is in the update filter.
- **Last owner:** demote and deactivate run in a transaction that also writes one `team` lock document, so two parallel changes conflict instead of both passing the count.
- **Promo limit:** today `usedCount` is only counted at payment and a full code still discounts. B52 reserves the use at checkout.
- **Concurrency token (`updatedAt`):** product, variant, price rule, promo, site settings, order pickup. Package prices stay a merge by guest type (ruled).

## 5. Refunds and idempotency

```
claim order → insert Refund {idempotencyKey (unique), amountMinor, status: pending}
  with amountMinor ≤ paid − refunded
→ Stripe refundUpTo(refunded + amountMinor)          (outside any transaction)
→ transaction: Refund succeeded, Order.refundedMinor, payment status, audit
→ release claim        (on failure: Refund failed, release, 409 provider_failed, nothing else)
```

Same key again: a succeeded refund returns its result; a pending one answers 409; a failed one is retried. A crash between Stripe and the database is healed by the retry, because `refundUpTo` subtracts what Stripe already sent. Refunds include payments in `partially_refunded`. A Stripe payment without a `pi_` reference fails loudly instead of being marked refunded.

## 6. Pagination contract

As in `admin/common.ts`: `?q&page&pageSize&sort` → `{ items, total, page, pageSize }`. Every sort ends with `_id` so pages are stable. Screens already handle a page past the end. Unpaged array endpoints (products, promos, team, partners) are capped at 200, newest first; if one nears the cap it becomes paged (contract change). CSV: batched by keyset, at most 10 000 rows, above that 422 `EXPORT_TOO_LARGE` (never a silently short file).

## 7. Error shape

`{ statusCode, code, message, error?, fields?: [{ path, message }] }`, plus any extra keys a route already sends.

| Status    | Meaning                                                                                    |
| --------- | ------------------------------------------------------------------------------------------ |
| 400       | input fails its schema (`VALIDATION_FAILED`, with `fields`)                                |
| 401 / 403 | signed out / not allowed (`FORBIDDEN`, `CROSS_SITE`)                                       |
| 404       | no such record                                                                             |
| 409       | state says no: refusal codes, `VERSION_CONFLICT` (stale `updatedAt`), `CANCEL_IN_PROGRESS` |
| 422       | valid input the rules refuse                                                               |
| 429       | rate limit                                                                                 |
| 500       | `INTERNAL`, no detail                                                                      |

The web `http` client maps these to `ClientResult` (`signedOut`, `forbidden`, `notFound`, `refused` + reason, `unknown`), once, in `lib/admin-api/http-request.ts`, using `authFetch`.

## 8. Indexes

Declared with the schema. "New field" ones come with their backfill.

| Collection          | Indexes                                                                                                                                                                                                                                                                | For                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| orders              | `{createdAt:-1,_id:-1}`, `{status:1,createdAt:-1}`, `{status:1,lastTripDate:1}`, `{firstTripDate:1,_id:1}`, `{'items.productId':1,createdAt:-1}`, `{'totals.totalMinor':1,_id:1}`, `{customerKey:1,createdAt:-1}`, `{'contact.phone':1}`, `{promoCode:1,createdAt:-1}` | list tabs, filters, sorts, detail, stats. `firstTripDate`, `lastTripDate` new |
| payments            | `{createdAt:-1,_id:-1}`, `{status:1,createdAt:-1}` (`orderId` exists)                                                                                                                                                                                                  | list, dashboard                                                               |
| refunds             | `{idempotencyKey:1}` unique, `{orderId:1,createdAt:-1}`, `{createdAt:-1,_id:-1}`                                                                                                                                                                                       | replay, totals, list                                                          |
| vouchers            | `{orderId:1}`                                                                                                                                                                                                                                                          | detail                                                                        |
| inventories         | `{date:1,variantId:1}` (unique `variantId,date,slot` exists)                                                                                                                                                                                                           | month, manifest, dashboard                                                    |
| auditlogs           | `{createdAt:-1,_id:-1}`, `{entityType:1,entityId:1,createdAt:-1}`, `{actorId:1,createdAt:-1}`                                                                                                                                                                          | audit, history                                                                |
| users               | `{role:1,isActive:1}`, `{customerKey:1}`                                                                                                                                                                                                                               | team, customers                                                               |
| products            | `{deletedAt:1,order:1}`                                                                                                                                                                                                                                                | tour list                                                                     |
| partnerapplications | `{status:1,createdAt:-1}`                                                                                                                                                                                                                                              | list                                                                          |

## 9. Defects found while planning (from code, not reproduced; fix test-first)

| #   | Defect                                                                                                                   | Effect                                                                  | Task |
| --- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | ---- |
| D1  | Inventory is created only when a tour is seeded, edited or copied, for 60 days. Nothing rolls it forward                 | On a kept database, no date is bookable 60 days after the last edit     | B1   |
| D2  | `ensureInventory` overwrites `capacity` on every package save                                                            | Calendar capacity changes would be lost, possibly below bookings        | B46  |
| D3  | Rate limit uses the socket address; all traffic arrives from the web proxy                                               | 180 requests a minute shared by every visitor                           | B2   |
| D4  | Legacy admin routes allow any `role: admin`                                                                              | An invited reservations or finance member would have full legacy access | B7   |
| D5  | Promo usage limit does not stop a discount                                                                               | Limit can be overrun                                                    | B52  |
| D6  | Parallel registers of one email answer 500, and the duplicate-key message puts the email in the log (seen by the Tester) | Personal data in logs                                                   | B3   |
| D7  | A Stripe webhook with a bad signature answers 500 (seen by the Tester)                                                   | Wrong status; Stripe retries                                            | B3   |

## 10. Tasks

**Status:** B1, B2 PASSED (in PR #1, with the S1 and badge fixes). Platform, Bookings, Dashboard, Tours, Team, Settings, Calendar, Promos and Payments PASSED, latest at 9a310b5. Next: customers and partners (B59–B62), B58b (a refund names the figure the dialog showed) and B58c, cleanup (B63). Open for the owner: cash received for pay-on-arrival; inviting an existing customer as staff; business details on vouchers; whether an earlier staff refund counts against a guest's policy refund.

Each is one commit, at most 3 files, spec first. The Proof column says what proves it. A task that does not fit is split with the Tech Lead's agreement and recorded here. **Cut-over** tasks also run the full web e2e with `E2E_API=1`.

### Stage B0: platform

| Task | Content and acceptance                                                                                                                                                                           | Proof                                                                                                                |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| B1a  | D1: insert-only horizon fill: every package of every non-deleted tour, today (Gulf) to `BOOKING_HORIZON_DAYS`; existing rows never touched; batched                                              | integration spec: missing days added, booked, capacity and blocked rows unchanged, safe to run twice and in parallel |
| B1b  | `ensureCurrent`: at most one fill per Gulf day and horizon across instances (stored marker), concurrent callers share a run, marked only after success                                           | second call same day writes nothing; failed run is retried                                                           |
| B1c  | `BOOKING_HORIZON_DAYS` (default 60, max 365); run on a timer (no boot fill: it raced the seeder; the read path covers cold starts); a failure is logged                                          | env spec; boot survives a failing fill                                                                               |
| B1d  | Quote and checkout call `ensureCurrent` before reading a slot (Vercel instances cannot rely on timers); a failed fill does not fail the request                                                  | with the clock moved on, a date beyond the seeded window can be quoted and checked out                               |
| B1e  | The tour availability list also calls `ensureCurrent`                                                                                                                                            | dates appear without a quote being asked                                                                             |
| B2a  | D3: the API keys limits on the visitor address the web proxy sends, trusted only with `PROXY_SHARED_SECRET`; otherwise as before                                                                 | two visitors get separate limits; header without the secret is ignored                                               |
| B2b  | Web proxy drops incoming `x-client-ip` and `x-proxy-secret` and sets them itself; check server-side render traffic                                                                               | unit test; a forged header does not get through                                                                      |
| B2c  | Server renders (GET, secret, `x-server-render`) skip the limit; request logs keep an allowlist of headers, never tokens                                                                          | log specs; forged headers from visitors are counted                                                                  |
| B3   | Error filter and `DomainError`; `apiErrorSchema` gains `code`, `fields`. D6: a duplicate key answers 409 and its value is never logged. D7: a bad webhook signature answers 400                  | filter spec (each status, 500 hides detail); storefront extras preserved                                             |
| B4   | `configureApp(app)` shared by `main.ts` and the test harness                                                                                                                                     | existing API specs green                                                                                             |
| B5   | `ZodPipe` with field errors                                                                                                                                                                      | pipe spec: unknown field, wrong type, coercion                                                                       |
| B6   | `staffRole`, `isActive` on User; staff guard, `@Can`, `@AdminController`; login and refresh refuse inactive. A deactivated or demoted member is refused on their very next request               | guard spec: four roles, customer, inactive, stale token role; same session, next request                             |
| B7   | D4: `@Can` on legacy admin and catalog routes                                                                                                                                                    | table spec per route and role; admin-cms spec green                                                                  |
| B8   | `GET me`; web `staff-access` uses it                                                                                                                                                             | contract spec; access unit test                                                                                      |
| B9   | Cross-site guard (ADR 9) and write rate limit by staff id (ADR 10); stricter limit on login and forgot. Also stricter limits on invite, export and refund; request logs drop query strings (P19) | specs: 403 `CROSS_SITE`, 429; log capture has no query string                                                        |
| B10  | Transaction runner                                                                                                                                                                               | commit, abort, retry spec; P1/P1b green                                                                              |
| B11  | Audit repository and writer (`record(change, session)`), indexes                                                                                                                                 | rolled-back change leaves no entry                                                                                   |
| B12  | `GET audit`                                                                                                                                                                                      | filters, paging, contract, 403 without `team.manage`                                                                 |
| B13  | Pagination and escaped-search query builders                                                                                                                                                     | unit specs; page past end; `_id` tiebreak                                                                            |
| B14  | Route-walking and contract-manifest spec                                                                                                                                                         | fails on a deliberately unguarded test route                                                                         |
| B15  | Lint rules for `src/admin/**` (standards §1)                                                                                                                                                     | lint fails on a seeded violation, then passes                                                                        |
| B16  | Web `http-request.ts`: `authFetch`, schema parse, `ClientResult` mapping                                                                                                                         | unit test per status                                                                                                 |
| B16a | Unknown stored `staffRole` gets 403 on `me`; route walker requires the cross-site guard; lint covers the `mongodb` driver and dynamic imports; one odd audit row cannot fail the whole list      | one spec or seeded violation each                                                                                    |

### Bookings

| Task | Content and acceptance                                                                                                                                                                                                                                                                            | Proof                                                                                      |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| B17  | Order fields `firstTripDate`, `lastTripDate`, `customerKey`, `refundedMinor`, indexes, idempotent backfill; checkout writes them. Historic refunds (P5 rule): a `refunded` payment counts in full, a `partially_refunded` one takes the `Refund <n>` note; dated ledger rows from the same source | backfill spec (old `Refund n` notes included)                                              |
| B18  | List repository: tabs, filters, sorts, search, counts in one aggregation                                                                                                                                                                                                                          | parity with `orderTabsOf` over every status; `explain` uses indexes                        |
| B19  | List mapper, service, controller. Includes `paymentMode`; guest count is `partyOf`                                                                                                                                                                                                                | contract; 403; search by reference, name, phone; two-trip booking counts guests once       |
| B20  | Detail repository and mapper (batched payments, vouchers, audit, customer figures); `priceLines` stored at checkout                                                                                                                                                                               | contract for old and new orders; query count fixed                                         |
| B21  | Detail service and controller                                                                                                                                                                                                                                                                     | 404, 403                                                                                   |
| B22  | Refund ledger: schema, repository (section 5)                                                                                                                                                                                                                                                     | unique key; cap under `Promise.all`                                                        |
| B23  | Refund service (Stripe mocked), used by cancel and late payment; D-rules of section 5. P18: payments in `partially_refunded` included; capped at amount minus refunded; order status unchanged by a partial refund                                                                                | failure changes nothing; replay; partial then cancel; partial then cancel returns the rest |
| B24  | Extract cancel from `booking.service.ts` into its own service (behaviour unchanged)                                                                                                                                                                                                               | P1/P1b and flows green                                                                     |
| B25  | Staff cancel with `reason`, `refundMinor`; `refunds.issue` when > 0                                                                                                                                                                                                                               | over-refund 409; two parallel cancels, one refund; seats released once                     |
| B26  | Pickup (with `updatedAt`), note                                                                                                                                                                                                                                                                   | 403, audit before/after, 409 on stale `updatedAt`                                          |
| B27  | Voucher resend, CSV export (formula-safe, UTF-8 BOM, audited, limited)                                                                                                                                                                                                                            | mail captured; non-Latin names; injection cells                                            |
| B28  | `updatedAt` in pickup contract, mock and screen                                                                                                                                                                                                                                                   | existing mock e2e green                                                                    |
| B29  | **Cut-over:** web `http.ts`, registry `live`, register module, delete legacy order routes and `bookings-classic`. Session expiry: a save answered `signedOut` keeps the draft; after signing in in a second tab the same save succeeds. A read redirects to sign-in                               | live e2e; no banner; browser test on the live API, two tabs                                |

### Dashboard

| Task | Content and acceptance                                                                                                      | Proof                                                               |
| ---- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| B30  | Dashboard repository: day aggregations in Gulf time (collected money only). Superseded orders are not payment failures (P6) | hand-counted seed with pay-on-arrival and refund; midnight boundary |
| B31  | Service and controller; money fields only with `reports.read`                                                               | contract for both shapes; empty day                                 |
| B32  | Tour report repository, service, controller (split rules of PHASE2_PLAN A1)                                                 | remainder on first line; totals count once                          |
| B33  | **Cut-over** dashboard and manifest (manifest endpoint moves here from calendar)                                            | live e2e; `summary` route removed                                   |

### Tours

| Task | Content and acceptance                                                                                                                                                                                                                                                                                                                                                    | Proof                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| B34  | `updatedAt` on product, variant, price rule: schema, contract, mock                                                                                                                                                                                                                                                                                                       | shared tests                                                                  |
| B35  | Screen sends `updatedAt`, words the conflict. A list (bullets, itinerary, FAQs) changed by someone else: nothing is overwritten and the screen offers to discard the edit                                                                                                                                                                                                 | mock e2e; browser test of the list 409                                        |
| B36  | Product repository and mapper (badge `instant` kept; bad stored cancellation reported)                                                                                                                                                                                                                                                                                    | contract over every seeded product                                            |
| B37  | List, get, create (hidden; city from shared list; photo rule). Refuses a photo value that is not a library name, upload or `https` link; refuses missing or extra cancellation figures (create and update)                                                                                                                                                                | 409 `slug_taken`; invisible on storefront; 400 per bad case                   |
| B38  | Update (changed fields, `updatedAt` checked), delete, duplicate. Same photo and cancellation refusals as B37                                                                                                                                                                                                                                                              | stale 409; TC totals unchanged                                                |
| B39  | Variants: create, update, price merge, inventory sync that keeps overrides. Adult and vehicle price > 0, child and infant may be 0; prices of switched-off or unused guest types are dropped from the stored package (`mergePrices`); every allowed type is priced while on sale. A slot or tour removed while the horizon fill runs must not stay bookable (seen in B1a) | `pricing.write` enforced; capacity below taken refused; table spec over kinds |
| B40  | Add-ons; asset upload (type sniffed, 3 MB). An extra may be free (AED 0)                                                                                                                                                                                                                                                                                                  | 403; wrong bytes refused                                                      |
| B41  | Shared engine: `percent`, `leadDays`, `isActive`. Must be merged before any price rule can be saved (B42)                                                                                                                                                                                                                                                                 | shared tests first; old quotes unchanged                                      |
| B42  | Price-rule CRUD. A fixed-amount rule for a guest type the package does not allow is refused; adult and vehicle > 0                                                                                                                                                                                                                                                        | 403 without `pricing.write`; quote reflects rule                              |
| B43  | **Cut-over** tours; delete legacy catalog routes and product screens. The list 409 (B35) checked in a browser on the live API                                                                                                                                                                                                                                             | live e2e; storefront quote shows a saved price; live two-editor test          |

### Team and settings

| Task | Content and acceptance                                                                                                                                                                                                | Proof                                                                                       |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| B44  | Team repository and service: list, invite (set-password link valid 72 h), update; own role and last owner rules; deactivate revokes refresh token. Deactivation revokes refresh tokens; nobody deactivates themselves | parallel demotion keeps one owner; deactivated refused at once; old refresh token gives 401 |
| B45  | Team controller, web `http.ts`, **cut-over**                                                                                                                                                                          | live e2e                                                                                    |
| B45a | Settings: `business` merge (never replaced), `updatedAt`, `GET/PUT site`; old form drops `business`. Test: the old form neither wipes nor restores `business` (it drops the block before saving)                      | legacy save keeps licence numbers; save from a stale old form keeps pause and licence       |
| B45b | Checkout respects booking pause; storefront reads business values; **cut-over** settings. The old settings form stays reachable by its link                                                                           | paused checkout 409; placeholders replaced                                                  |

### Calendar

| Task   | Content and acceptance                                                                                                                                                                    | Proof                                                                                  |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| B46    | D2: inventory sync never overwrites a staff-set capacity; `partnerHold`, `note`, `reason` fields. A slot or tour removed while the horizon fill runs must not stay bookable (seen in B1a) | override survives a package save and the daily job                                     |
| B47    | Checkout, `takeSeats` and `remainingSeats` respect `partnerHold`                                                                                                                          | hold not sold; late payment respects it                                                |
| B48    | Month read (days without rows built from the package). Each slot carries `unit` (seats or vehicles)                                                                                       | month and week agree                                                                   |
| B49    | Day write (conditional), close and close-preview (upsert rows, so beyond-horizon days stay closed)                                                                                        | 409 `below_taken` under race; storefront refuses closed day                            |
| B49c–f | Closure records (ADR 12): store and resolve; close and day write; storefront list, quote, cart, checkout and late payment; month, preview and dashboard                                   | nothing sells on a closed day, including what was added later; checkout racing a close |
| B50    | **Cut-over** calendar                                                                                                                                                                     | live e2e                                                                               |

### Promos

| Task | Content and acceptance                                                                                                                                                                                                          | Proof                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| B51  | Promo fields and shared redemption rules                                                                                                                                                                                        | existing codes unchanged                                         |
| B52  | D5: reserve a use atomically at checkout, release on expiry or failure; first-booking, per-guest, tour, pax rules; zero total needs no card. A 100% code gives a zero-total checkout with no card step, confirmed with vouchers | parallel checkouts hold the limit; P1/P1b green; zero-total flow |
| B53  | CRUD and stats                                                                                                                                                                                                                  | `code_taken`, `limit_below_used`, each order once                |
| B54  | **Cut-over** promos                                                                                                                                                                                                             | live e2e                                                         |

### Payments

| Task | Content and acceptance                                                                    | Proof                                                   |
| ---- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| B55  | List repository (payments and refunds, totals)                                            | totals equal all filtered rows                          |
| B56  | List and CSV (VAT rules, OQ18)                                                            | contract; negative refunds                              |
| B57  | `POST orders/:id/refunds`; booking stays active. Unpaid pay-on-arrival cannot be refunded | over, replay, parallel with cancel, Stripe failure; 409 |
| B58  | **Cut-over** payments                                                                     | live e2e                                                |

### Customers and partners

| Task | Content and acceptance                                                            | Proof                                              |
| ---- | --------------------------------------------------------------------------------- | -------------------------------------------------- |
| B59  | Customer aggregation (orders and accounts by `customerKey`), summary              | one person, many orders, once; average rule of P19 |
| B60  | List, detail, export (`customers.export`, audited)                                | 403 for reservations and finance export            |
| B61  | Partners: list and decisions (conditional update), indexes                        | approve idempotent; final states                   |
| B62  | **Cut-over** customers and partners                                               | live e2e                                           |
| B63  | Cleanup: unused mock paths, old controllers, `summary`; release checklist updated | full suite                                         |

## 11. Owner rulings in force

- Adult and per-vehicle prices are above 0; child and infant may be 0. An extra may be free.
- A payment arriving after the hold expired is confirmed if seats are free, else refunded (built in P1b).
- The rulings in `docs/PHASE2_PLAN.md` sections 3 and 4 apply to every task. The one replaced is P2's `Origin` check (ADR 9: the proxy removes the header).

## 12. Not verifiable here

Real Stripe refunds (no test keys), SMTP delivery, Redis queue, the proxy's forwarded address on Vercel.
