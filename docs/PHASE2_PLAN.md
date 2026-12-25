# Phase 2 plan: admin panel

Branch: `claude/admin-panel-phase2` (from `5591a52`). No merge into `main` or `claude/funny-faraday-fe8oxq`, no PR.
Status: **approved by the owner** (relayed by the coordinator), with the OQ defaults in force and one change: **UI first, contract first, then API** (section 4).
Standards: `docs/ENGINEERING_STANDARDS.md` applies to every task.
Boards: `docs/design/boards/Admin*.dc.html` (18). The boards win on layout. They do **not** win on data: their names, numbers and claims are sample content and are never copied into code.
Companion: `docs/PHASE2_NOTES.md`, `docs/IMPLEMENTATION_PLAN.md` section 8.

---

## 1. Current state

### 1.1 Web

One page, `/[locale]/admin`, renders `components/admin-console.tsx` (1077 lines) with seven tabs held in React state (no URLs).

| Tab today                        | Component                           | Board in Phase 2             | Verdict                                  |
| -------------------------------- | ----------------------------------- | ---------------------------- | ---------------------------------------- |
| Bookings (summary, list, cancel) | `AdminView` in `account-panels.tsx` | Dashboard, Bookings, Booking | Rebuild                                  |
| Products                         | `ProductsTab`, `ProductEditor`      | Tours                        | Keep the save logic, rebuild the screens |
| Services (categories)            | `ServicesTab`                       | none                         | Keep, move to its own route              |
| Home content                     | `admin-home-content.tsx`            | none                         | Keep, move                               |
| Website text                     | `admin-text.tsx`                    | none                         | Keep, move                               |
| Journal                          | `admin-journal.tsx`                 | none                         | Keep, move                               |
| Site                             | `SiteTab`                           | Settings                     | Restyle and extend                       |

**Services, Home content, Website text and Journal have no board but are working features.** They stay, under a "Content" group in the sidebar. Dropping any of them would be a regression.

Admin calls use plain `fetch`, so they fail once the 15-minute access cookie expires. `lib/session.ts` (`authFetch`) from Phase 1 is not used here.

### 1.2 API (`/v1/admin/*`, guard: `JwtAuthGuard` + `RolesGuard`, role `admin`)

| Exists                                                        | Notes from reading the code                                                              |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `GET summary`                                                 | Today only. Counts by booking date, not trip date.                                       |
| `GET orders`                                                  | Newest 100. No search, filter, paging or detail.                                         |
| `POST orders/:id/cancel`                                      | Admin cancel always refunds the full total. No amount, no reason.                        |
| `POST orders/:id/notes`                                       | Audited.                                                                                 |
| `GET products`, `GET audit`                                   | Audit: last 50, no filter.                                                               |
| `GET/PATCH/DELETE catalog/products[/:id]`, `POST …/duplicate` | Hand validation, soft delete. **No create.** Only base (priority 0) prices are editable. |
| `GET/PATCH catalog/categories[/:id]`                          |                                                                                          |
| `GET/PUT site`, `GET/POST/PATCH/DELETE posts`, `POST assets`  | Photos stored in MongoDB, 3 MB limit.                                                    |

Public data that admin screens will read: `PartnerApplication` (status `pending`, no admin endpoint), `ContactMessage` (no admin endpoint), `Promo` (seed only), `Inventory` and `Hold` (no admin endpoint), `Payment`, `Voucher`, `NewsletterSubscriber`.

### 1.3 Defects found while planning (from code, **not reproduced**; fix test-first)

1. **Double cancel race.** `booking.cancel` refunds, then updates inventory and status, with no lock and no Stripe idempotency key. Two simultaneous calls can both try to refund and both release seats. (Task P1.)
2. **Revenue overstated.** `summary` sums orders with status `confirmed`, which includes unpaid pay-on-arrival bookings. (Task P6.)
3. **Stale role.** `RolesGuard` trusts the role in the token, so a removed admin keeps access for up to 15 minutes. (Task P2.)
4. A Stripe payment whose stored reference is not a `pi_…` intent is marked refunded with no Stripe call. Rare path; Task P18 makes it fail loudly.

### 1.4 What the boards show that does not exist at all

Drivers, vehicles, assignment and check-ins ("Pickups late", "Assign vehicle", "Driver app"); WhatsApp inbox; external reviews (Google, Tripadvisor, GetYourGuide); external sales channels; two-step sign-in; manual "New booking"; "Change date"; tax invoice; pay links; disputes and payouts; "Reports", "Add-ons" and "Pickups and fleet" nav items (**no boards**); global search; notifications.

Rule for the build: **a control that has no working backend is not rendered.** No dead buttons, no sample numbers. Each omission is listed in the release checklist.

---

## 2. Technical decisions

- **Routes:** `/[locale]/admin/<module>`, one layout with sidebar and top bar. Components in `components/admin/<module>/`.
- **Language:** English, left-to-right, also under `/ar/admin` (see OQ2). Strings live in one typed file per module, not in `messages/*.json`.
- **API:** one NestJS module per domain in `apps/api/src/admin/<domain>/` (controller → service → model). Input and output are the zod schemas in `packages/shared/src/admin/`; `zod-to-json-schema` is approved for Swagger.
- **Lists:** `?q&page&pageSize(≤100)&sort` in, `{ items, total, page, pageSize }` out.
- **Money:** integer minor units + currency. **Dates:** Gulf time (`Asia/Dubai`) for "today", trip date and day grouping.
- **Permissions:** a pure map `can(staffRole, permission)` in `packages/shared`; the API enforces it, the web only hides.
- **Tests:** every API task writes the failing spec first (`apps/api/src/e2e/admin-*.spec.ts`). Web: Playwright with mocked `/v1/admin/*`, plus `@api` flows the coordinator runs.
- **API tests:** the Phase 2 Developer and Tester sessions can run the API (`MONGO_MEMORY=true`, `E2E_API=1`). Each runs its own API and `@api` tests; the coordinator does the final run.
- **Task size:** ≤3 files, one commit. A new controller also touches `app.module.ts`, which counts.

Permissions: `bookings.read`, `bookings.write`, `refunds.issue`, `catalog.write`, `pricing.write`, `partners.manage`, `reports.read`, `customers.export` (owner and admin), `content.write`, `team.manage`, `settings.write`.

---

## 3. Modules

Common acceptance (**C**), applied to every module:

- 1440: matches the board section by section, minus listed omissions.
- 390: only screens with a Mobile board (Today, Booking, Calendar, Promos, Refunds, Reviews) match it; tap targets ≥44px.
- 1024: no page overflow; tables scroll inside their own container.
- Signed out → login; signed-in non-staff → "no access" page; missing permission → control hidden **and** API 403.
- Expired access cookie: reads and writes still work.
- Every mutation appears in the audit log. Loading, empty and error states exist. axe: 0 serious/critical.
- Storefront e2e stays green.

Task lists are in section 4. Task ids written in this section (A2-T4 and so on) are replaced by the ids there.

Paths below are under `/v1/admin`. "new" means the endpoint does not exist.

### A0 Shell and kit

Boards: the sidebar and top bar of every desktop board; the bottom bar of the Mobile boards.

Bottom bar (ruled after U6–U9, still owed, done before Stage U ends): on phone widths, `Today`, `Bookings` and `More` (opens the drawer). The boards' `Pickups` and `Inbox` have no backend and are omitted. Items follow the same permission and module-source rules as the sidebar, so a normal build shows no dead entry. It never covers content or a save bar.
API: `GET me` (new) → `{ id, name, email, staffRole, permissions[] }`; staff.
Data: `User.staffRole` (`owner|admin|reservations|finance`, default `owner` for existing admins).

Acceptance: C; every old tab works at its new URL (the Tester saves one change in each); deep links survive reload.

### A1 Dashboard and Today

Boards: `AdminDashboard`, `AdminTodayMobile`.
API (new):

- `GET dashboard?date=YYYY-MM-DD` → `{ revenueMinor, revenueSameDayLastWeekMinor, newBookings, bySource[], guestsToday, departures:[{ time, productId, title, variant, guests, booked, capacity }], refundsMinor, refundsCount, attention:[{ type:'payment_failed'|'no_pickup'|'partner_application', orderId?, reference?, text }] }`; `bookings.read`; money fields only with `reports.read`.
- `GET reports/tours?from&to` → `[{ productId, title, bookings, guests, revenueMinor, fillRate }]`; `reports.read`.

Omitted: live check-in status, late pickups, cars and drivers, WhatsApp chats, reviews (until A7), day-sheet PDF, "New booking".

Acceptance: C; figures equal a hand count on seeded data including one pay-on-arrival and one refund; a day with no departures renders. Depends: A0.

Report rules (ruled during U6–U9): revenue is money collected, so money kept on a cancelled booking counts in that tour's revenue, split by line total with the remainder on the first line; the booking adds nothing to bookings, guests or fill rate. Tour revenue is always net of refunds: a partly refunded paid order counts what was kept, split the same way. The dashboard's daily revenue stays money collected that day, with refunds in their own card, so the two are not meant to add up. `totals.guests`, like `totals.bookings`, counts each booking once.

Refunded amounts for the reports: P5 adds `Order.refundedMinor`, written by every refund path (cancel and late payment), and P6 reads it, never Stripe. For orders refunded before it exists: a `refunded` payment counts its full amount, a `partially_refunded` one takes the amount from the order's `Refund <n>` note. `reports/tours` returns `{ rows, totals: { bookings, guests, revenueMinor, fillRate } }`, with `totals.bookings` counting each order once.

### A2 Bookings and booking detail

Boards: `AdminBookings`, `AdminBooking`, `AdminBookingMobile`.
API:

- `GET orders?q&tab=all|upcoming|pending|needs_pickup|completed|cancelled&tripFrom&tripTo&productId&source&sort&page` (**changes** the response to the paged shape; adds `counts`) → items `{ id, reference, bookedAt, guest, pax, items:[{title,variant,date,slot}], pickup, source, totalMinor, paymentState, status }`; `bookings.read`.
- `GET orders/:id` (new) → order, items with lines and cancellation deadline, travellers, contact, payments, vouchers, notes, audit entries, customer summary.
- `GET orders/export.csv` (new), same filters; `bookings.read`; audited.
- `POST orders/:id/voucher/resend` (new) → `{ sent:boolean }`; `bookings.write`; audited.
- `PATCH orders/:id/pickup` `{ pickup, requests }` (new); `bookings.write`.
- `POST orders/:id/cancel` `{ reason, refundMinor? }` (changed); `bookings.write`, and `refunds.issue` when money is returned.
- `POST orders/:id/notes` (exists).

Data: `Order.cancelReason`, `Order.refundedMinor`, `Order.cancellingAt`; index on `createdAt`, `status`, `items.date`.
Omitted until decided: Change date (OQ5), Add trip, Edit guests, New booking (OQ6), Assign vehicle, invoice (OQ7).

Acceptance: C; search by reference, name, phone; tab counts equal filtered totals; two parallel cancels give one refund; refund cannot exceed what was paid; CSV opens with non-Latin names intact. Depends: A0.

### A3 Tours and pricing

Board: `AdminTours`.
API: existing catalog endpoints; `POST catalog/products` (new, creates **hidden**; takes every field the model requires, including `meetingPoint`, `confirmationType` and `cancellation`); `PATCH catalog/products/:id` extended with `itinerary, whatToBring, faqs, pickupZones, meetingPoint, cancellation, seo`; `…/variants` and `…/addons` create, update, deactivate (new); `…/price-rules` CRUD (new): `{ paxType, amountMinor|percent, validFrom?, validTo?, daysOfWeek?, leadDays?, priority, active }`; `catalog.write`, prices need `pricing.write`.
Data: price-rule conditions the shared pricing engine lacks (lead time, percent) are added **in `packages/shared` first, test-first**, because checkout uses the same engine.
Omitted: review counts until real, "Was AED" strike prices (needs legal basis, OQ10).

Acceptance: C; a saved price shows on the storefront quote; an order already placed keeps its price; the TC totals in `docs/TEST_CASES.md` are unchanged with no new rules; a new product is invisible until published. Depends: A0.

Parity with the old products screen, required before tours go live (P7): copy, delete (with a confirm step) and show/hide on the tour detail, and the filter by service on the list, although the board shows none of them. Removing one is the owner's decision.

Known limit (accepted): the browser's Back button does not warn about unsaved tour changes, because the Next router gives no hook for it. Reload, closing the tab and links do warn.

Cancellation policy (ruled after the Details review): `free_until_hours` requires `hours`; `partial` requires `hours` and `percent`; `non_refundable` carries neither. Without them the engine reads 0 hours, which means a full refund right up to the start. The contract enforces it now; P7 enforces the same on every write, and checks stored products for missing values.

Session ended while saving (ruled after the save bar fixes, due with U14): a `signedOut` answer to a save does not redirect. The screen keeps the draft and says to sign in in a new tab and save again. Reads still redirect. The same applies to every later form. Signing in in the second tab is checked against the live API when the first admin module goes live (not yet verified).

Tour photo (ruled after the Photos review): a photo is a name from the library (the list lives in `packages/shared`), an upload, or an `https` link; any other word is refused by the contract, and by the API in P7. The screen does not save a photo whose preview fails to load. The server never fetches a pasted link.

Package prices (ruled after U13a): a package keeps an adult or a per-vehicle price, otherwise the guest would see "From AED 0". The shared contract enforces it, and P7 does too.

Guest types and layout (ruled on the U13a findings): a package priced per vehicle needs only the vehicle price, whoever it carries. A package priced per person has a price for every guest type it allows (adult; child and infant when allowed, where a typed 0 means free; the adult or vehicle price is above 0, unless the owner says free tours exist; price rules with a fixed amount follow the same limits). The contract and P7 enforce it. Saves send changed fields only; two people changing the same field is last write wins. The `AdminTours` packages table is the layout at desktop width (fields it lacks open per row); cards below that.

Price changes (ruled after the U13a fix): `prices` in a package PATCH is a merge by guest type. Only the listed types change, so the screen sends only the changed ones and cannot put back a price changed by someone else since it was read. A price for a type that is then switched off is dropped. `hasEveryPrice` is applied to the merged result, in the mock and in P7, when that result is on sale: taking a package off sale is always allowed, even with prices missing, and putting it back on sale needs them.

The merged package keeps only the prices its kind uses (`mergePrices`, mock and P7, on create too): a shared package drops the vehicle price; a private or VIP package that has a vehicle price drops the per-person prices. A leftover one would feed the website's "from" price.

What counts as one field for saves (ruled before U14): a text with its two languages is one field, and so is a whole list (bullets, itinerary, FAQs). The screen builds it from the latest read plus the parts the person typed; two people changing the same field at once is last write wins. Lists are stricter (changed after the U14 review, because rows have no identity and a translator's work could be wiped): before saving an edited list the screen reads the tour again, and if that list differs from the one the edit started from, it does not save it. It says the list was changed by someone else and offers to discard the edit to that list. Other fields in the same save go through. P7 closes the gap between that read and the write: products carry `updatedAt`, a PATCH sends the one it compared against, and a newer stored value answers 409, shown with the same "changed by someone else" message. Package prices are the exception above (merged by guest type). Package and add-on Arabic names are edited where their English names are; Arabic is never filled in automatically.

### A4 Calendar and availability

Boards: `AdminCalendar`, `AdminCalendarMobile`.
API (new): `GET availability?productId&month` → days `{ date, closed, reason?, slots:[{ variantId, slot, capacity, booked, held }] }`; `PUT availability/:date` `{ productId, closed?, reason?, slots?:[{variantId,slot,capacity}] }`; `POST availability/close` `{ productId?, from, to, reason }`; `GET availability/:date/manifest`. `catalog.write`; manifest `bookings.read`.
Data: `Inventory.note`, `Inventory.partnerHold`; `closed` uses the existing `blocked`.
Rules: capacity never below booked + held; inventory changes in a transaction; closing a day does **not** cancel bookings, it lists them.

Acceptance: C; a closed date cannot be booked on the storefront; lowering capacity below bookings is refused with a message; month and week views agree. Depends: A0, A3 (variants).

Ruled before U18: the contract gains `partnerHold` per slot and a day `note` (both already listed under Data but missing from it). Seats left are capacity minus booked, held and partner hold, and capacity cannot go below their sum. `slots` in a day's PUT is a merge by package and time, so only changed slots are sent. Closing days asks to confirm, says how many booked guests are on them, and cancels nothing. P13/P14 make checkout respect the partner hold. Each availability slot carries `unit` (`seats` or `vehicles`), set by the server from the package's kind, and the two are never added together. Closing a single day asks to confirm, like closing a range. On phones the layout follows `AdminCalendarMobile`, minus the omitted parts. The count before confirming comes from a read-only `GET availability/close-preview?productId&from&to`, not a flag on the closing POST, so a lost or ignored flag can never close days. After closing, the screen shows the list the POST returned, which may include newer bookings.

### A5 Customers and partners

Boards: `AdminCustomers`, `AdminPartners`.
API (new): `GET customers?q&segment&page` → grouped by email from orders and accounts `{ email, name, phone, bookings, spendMinor, lastTrip, nextTrip, source, marketingOptIn:null }`; `GET customers/:id` (opaque keyed hash of the email, so no address appears in a URL); `GET customers/export.csv`; `GET partners/applications`; `POST partners/applications/:id/{approve|reject|ask}`. `bookings.read`; partner actions `partners.manage`; export audited.
Data: `PartnerApplication.status|decidedBy|decidedAt|note`; new `Partner { company, email, type, commissionPct?, active }`.
Omitted: country, review rate, tags, segments messaging, partner revenue, invoices, logins (no partner bookings exist yet: OQ11).

Acceptance: C; one person with several orders appears once; approve is idempotent. Depends: A0, A2.

Ruled before U25: omit the board's privacy sentence (nothing is deleted automatically, OQ13), its headline figures and the partner table, none of which have data. A partner decision is recorded only: no screen text may promise a login, rates, a link or a message to them. Approve and reject ask to confirm and are final; after "ask for details" either is still possible. Customer search text stays out of the page address; P19 does not log query strings.

Ruled on U26: build the customers sort (next trip first by default, or highest spend) as a `sort` parameter. Omit the "First channel" filter (the website is the only source) and the "Spend" filter (no bands are defined).

### A6 Payments and refunds

Boards: `AdminPayments`, `AdminRefundsMobile`.
API (new): `GET payments?type&status&from&to&page` → `{ when, reference, guest, provider, type, amountMinor, status }` plus totals; `GET payments/export.csv` (VAT columns); `GET refund-requests`; `POST refund-requests/:id/{approve|decline}`; `POST orders/:id/refunds` `{ amountMinor, reason }` partial refund. `reports.read`; money actions `refunds.issue`.
Data: new `Refund { orderId, amountMinor, reason, actorId, providerRefundId, status }`; `RefundRequest` only if OQ4 says guests request refunds.
Omitted: payout, disputes, card brand and last 4, pay links (need Stripe data: OQ8). "Open Stripe" is a plain link.

Acceptance: C; the sum of refunds never exceeds the payment; a failed Stripe call leaves status unchanged and shows the error; totals match the list. Live Stripe refunds are **not verifiable** until test keys exist. Depends: A0, A2.

Ruled before U23: a refund here leaves the booking active (cancelling stays on the booking screen), and the dialog says so. It states what is left to refund, requires a reason and confirms. The idempotency key is kept while the same amount and reason are retried and replaced when either changes; after no answer (`unknown`) the screen reloads the payment before allowing another try. P18 also checks the refunds Stripe already holds, as P1 does, and must not rely on the key alone. Unpaid pay-on-arrival rows cannot be refunded. CSV cells are formula-neutralised.

Ruled on the U24 review: after `unknown`, compare the reloaded refundable amount with the one the dialog showed. If it fell, say a refund was recorded, show the new amount and drop the key; another refund then needs a new, deliberate confirm. If it did not, retry with the same key. No refund can be sent while the reload has failed. CSV: a refund is a negative amount with negative VAT; due, failed and cancelled rows carry no VAT figure. That VAT treatment is a default for the owner's accountant to confirm (OQ18).

### A7 Reviews

Boards: `AdminReviews`, `AdminReviewsMobile`.
**Blocked by OQ9.** The boards aggregate Google, Tripadvisor and GetYourGuide; no connection or data exists.
Default if approved: on-site reviews from guests with a completed booking, moderated in admin, with a public reply. No external sources.
API (new): `POST reviews` (guest, reference + email), `GET reviews?status&stars&productId`, `PATCH reviews/:id` `{ status, reply }`; `content.write`.
Data: `Review { orderId, productId, rating 1–5, text, locale, status, reply }`, one per order item.

Showing reviews on the storefront and a "write a review" page are **extra scope**, planned only after OQ9.

### A8 Promo codes

Boards: `AdminPromos`, `AdminPromosMobile`.
API (new): `GET/POST promos`, `PATCH promos/:id` (pause, edit), `GET promos/stats?days`; `pricing.write`.
Data: `Promo.active`, `productSlugs[]`, `perGuestLimit`, `firstBookingOnly`, `minPax`; redemption checks move into `packages/shared`, test-first.
Note: today a usage limit is counted at payment and checked when the code is applied; A8-T1 tests whether the limit can be overrun.

Acceptance: C; existing codes behave as before; a paused code is refused; limits hold under parallel checkouts. Depends: A0.

Ruled before U21: the stats answer also carries revenue after discount per code and the totals the board shows (bookings with a code, all bookings), and counts each order once. A duplicate code is refused (typed reason); a usage limit cannot be set below the times already used; editing a code never changes past orders. Board items with no data are omitted (`Internal` status, email-and-phone check, returning-guest warning). 100% codes exist on the board: P16 must handle a zero total (no card charge).

### A9 Team and settings

P12, required: the old settings form PUTs the site document without `business`. The API keeps the stored `business` when it is absent (merge, never replace), test first; otherwise a save there wipes the licence numbers, TRN and booking pause. Keeping it when absent is not enough: the old form sends back the whole document it loaded, so once `GET` returns `business` it would restore a stale copy and could reopen paused booking. In the same P12 change the old form drops `business` before saving, with a test.

Ruled on the team screen: a member carries `isInvitePending` (invited, no password set yet; shown as "Invite sent"). The staff guard (P2) loads the user on every admin request, refuses an inactive one and uses the stored role, never the one in the token; P11 also revokes the refresh tokens of a deactivated member. The dialogs' promises stay as written and must be true before the team screen goes live.

Ruled before U15: the team cannot deactivate themselves or remove the last owner; turning the booking pause on asks to confirm; a settings save is a fresh read plus only the typed fields, never overwriting one that changed meanwhile (P12 adds the `updatedAt` check); the old settings form stays reachable by a link from the new screen until the owner says where its other fields belong.

Boards: `AdminTeam`, `AdminSettings`.
API (new): `GET team`, `POST team/invite` `{ email, name, staffRole }` (reuses the set-password link), `PATCH team/:id` `{ staffRole, active }`; `team.manage`. `PUT site` extended with legal name, licence, DTCM, TRN, address, support hours, booking pause; `settings.write`. `GET audit?entity&actor&page`.
Data: `User.active`, `invitedAt`; site settings fields (shared schema).
Rules: the last owner cannot be removed or demoted; nobody changes their own role; deactivating revokes the refresh token.
Omitted: driver app, two-step sign-in (OQ3), editable role matrix (fixed in code), integrations, messages, logo upload.
Effect on the storefront: saved licence, TRN and address replace the Phase 1 bracket placeholders.

Acceptance: C; each role sees only what the matrix allows (table-driven test for all four); a deactivated user is refused on the next request. Depends: A0.

---

## 4. Order of work and task list

Each task is at most 3 files and one commit. A task that turns out to need more is split by the Developer with the Tech Lead's agreement. Module names refer to section 3 (boards, endpoints, data, acceptance).

**Stage F (foundation) → Stage C (contracts) → Stage U (all screens on mock data) → Stage P (API, then switch to live).**

Behaviour during stages U: the old working admin stays in use. A module shows its new screen only in mock mode or once `live` (standards section 2).

### Stage F: foundation and shell (hand over first)

| Task | Files                                                                                                        | Content                                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1   | `apps/web/eslint.config.mjs`                                                                                 | For `components/admin/**`, `app/[locale]/admin/**`, `lib/admin-api/**`: max-lines 200, no `any`, no non-null assertion                                           |
| F2   | `shared/src/admin/permissions.ts`, `permissions.test.ts`, `shared/src/index.ts`                              | Permission map, test first                                                                                                                                       |
| F3   | `shared/src/admin/common.ts`, `common.test.ts`, `shared/src/index.ts`                                        | Paging, money, ids, errors, `me` schema                                                                                                                          |
| F4   | `web/lib/admin-api/registry.ts`, `registry.test.ts`, `web/next.config.ts`                                    | legacy/mock/live rule; production build refuses mock except with the e2e-only opt-in (standards §2); test all three cases                                        |
| F4b  | `web/playwright.config.ts` + one spec                                                                        | Second web server: mock build in `.next-mock`, its own port and Playwright project for admin mock specs; storefront and old-admin specs stay on the normal build |
| F5   | `components/admin/ui/card.tsx`, `ui/status-pill.tsx`, `ui/page-header.tsx`                                   | Kit                                                                                                                                                              |
| F6   | `ui/data-table.tsx`, `ui/pager.tsx`, `ui/state-panel.tsx`                                                    | Loading, empty, error, no-permission                                                                                                                             |
| F7   | `ui/filter-bar.tsx`, `ui/tabs.tsx`, `ui/dialog.tsx`                                                          | Kit                                                                                                                                                              |
| F8   | `components/admin/shell/sidebar.tsx`, `shell/top-bar.tsx`, `shell/nav-items.ts`                              |                                                                                                                                                                  |
| F9   | `app/[locale]/admin/layout.tsx`, `shell/mobile-nav.tsx`, `shell/access-gate.tsx`                             | Storefront header hidden; signed-out and non-staff states                                                                                                        |
| F10  | `components/admin/categories/categories-panel.tsx`, `admin/content/categories/page.tsx`, `admin-console.tsx` | Move Services out of the console                                                                                                                                 |
| F11  | `components/admin/settings/site-settings-form.tsx`, `admin/settings/page.tsx`, `admin-console.tsx`           | Move Site                                                                                                                                                        |
| F12  | `admin/content/home/page.tsx`, `admin/content/website-text/page.tsx`, `admin/content/journal/page.tsx`       | Route the three existing components unchanged                                                                                                                    |
| F13  | `components/admin/products/product-list.tsx`, `admin/products/page.tsx`, `admin-console.tsx`                 | Move the product list                                                                                                                                            |
| F14  | `products/product-editor.tsx`, `products/use-product-editor.ts`, `admin-console.tsx`                         | Move the editor; split further if over the size limit                                                                                                            |
| F15  | `admin/bookings-classic/page.tsx`, `admin/page.tsx`, `admin-console.tsx`                                     | Old bookings view gets its route; console removed                                                                                                                |

F acceptance: every old tab works at its new URL (the Tester saves one change in each); deep links survive reload; kit passes axe.

### Stage C: contracts (before the screens of that module)

One task per domain, each `shared/src/admin/<domain>.ts`, its test, and `shared/src/index.ts`, covering **every** new endpoint in section 3:
C1 dashboard and reports, C2 orders, C3 catalog and pricing, C4 availability, C5 customers, C6 partners, C7 payments and refunds, C8 promos, C9 team, settings and audit. Reviews (C10) waits for OQ9.

### Stage U: screens on mock data

Every module has one client task first: `lib/admin-api/<domain>/{client.ts, mock.ts, fixtures.ts}`. Then the screens, each with its e2e spec in a following task where 3 files would be exceeded.

| Task    | Module                      | Screens                                                                                   |
| ------- | --------------------------- | ----------------------------------------------------------------------------------------- |
| U1–U5   | Bookings (A2)               | client; list and filters; detail; actions and cancel dialog; mobile detail                |
| U6–U9   | Dashboard (A1)              | client; KPIs and departures; attention, tours, sources; mobile Today                      |
| U10–U14 | Tours (A3)                  | client; list; details, inclusions, photos; pricing, rules, add-ons; Arabic, SEO, save bar |
| U15–U17 | Team and settings (A9)      | client; team; settings                                                                    |
| U18–U20 | Calendar (A4)               | client; month and day panel; close, manifest, mobile                                      |
| U21–U22 | Promos (A8)                 | client; list, editor, mobile                                                              |
| U23–U24 | Payments (A6)               | client; table, refund dialog, mobile                                                      |
| U25–U27 | Customers and partners (A5) | client; customers; partners                                                               |
| U28     | all                         | e2e sweep: states, 1024 overflow, axe                                                     |

U acceptance: common acceptance C (section 3) against the mock, except API, audit and permission enforcement, which are checked in stage P.

### Stage P: API, then switch to live

The task list now lives in `docs/BACKEND_PLAN.md` section 10; the rulings below still apply.

Each row is split into tasks of at most 3 files in the order spec → service → controller/module. The last task of each group flips the module to `live` in the registry and adds its `http` client; no screen file changes.

| Task    | Content                                                                                                                                                                                                                                                                                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **P1**  | **Double-refund fix** (single-flight cancel, idempotency key). First API task. Customer cancel behaviour otherwise unchanged; full storefront `@api` suite                                                                                                                                                                                                               |
| **P1b** | **Late payment on a closed order** (test first with a simulated webhook): `finalize` must not revive a cancelled or failed order without seats. If seats are still free, book them and confirm; otherwise record the payment, refund it and tell the customer. Also covers cancelling a `pending_payment` order Stripe has already charged. Full storefront `@api` suite |
| P2      | Staff guard, `@Can`, `GET me`, route-walking spec, `Origin` check, `ZodValidationPipe`                                                                                                                                                                                                                                                                                   |
| P3–P5   | Orders: list (includes `paymentMode`, also in contract C2, so the cancel dialog can state exactly what is refunded); detail; export, resend, pickup, cancel with amount                                                                                                                                                                                                  |
| P6      | Dashboard and reports (collected money only)                                                                                                                                                                                                                                                                                                                             |
| P7–P10  | Catalog: create and fields; variants and add-ons; shared pricing rules; price rules. P7 must keep the `instant` badge: the API's `BADGES` list drops it on save today, so editing a seeded product in the old editor silently removes it                                                                                                                                 |
| P11–P12 | Team and audit; settings, placeholders, booking pause                                                                                                                                                                                                                                                                                                                    |
| P13–P14 | Availability read; write, close, manifest                                                                                                                                                                                                                                                                                                                                |
| P15–P16 | Promo rules in checkout; promo CRUD                                                                                                                                                                                                                                                                                                                                      |
| P17–P18 | Payments list and export; refund ledger and partial refunds                                                                                                                                                                                                                                                                                                              |
| P19–P20 | Customers; partners                                                                                                                                                                                                                                                                                                                                                      |
| P21     | Remove `bookings-classic`, `AdminView`, mock flag paths no longer needed, legacy tokens in admin                                                                                                                                                                                                                                                                         |

**Release safety, required for "Stage U passed":** the release branch is cut at the end of Stage U, so a build without `NEXT_PUBLIC_ADMIN_DATA` must work as an admin panel. (a) `/admin` and the bookings, products, content and settings entries open the existing screens against the real API until their module is live; `/admin` keeps redirecting to `bookings-classic` when the dashboard is not live. (b) A module with neither a live API nor an existing screen has no nav entry, and its address shows the "unavailable" state. (c) No sample text in the build. A U task never removes or re-points an existing screen in a normal build; e2e in the live project proves (a) and (b).

**Left open by U1–U5:** the bookings list has no tour filter until the catalogue client exists (add it with U10–U14); the detail contract has no per-item status or photo (P3 keeps it that way unless the contract is changed first). A booking's guest count is `partyOf` (largest number per age group over its trips), and the list API must use it.

**P18, partial refunds (ruled at U1 review):** a partial refund that keeps the booking leaves `order.status` as it is (`paid` or `confirmed`); only the payment becomes `partially_refunded`. The order statuses `refunded` and `partially_refunded` mean cancelled and move an order out of Upcoming. `refundPayment` today looks only for a payment in status `paid`, so after a partial refund a later cancel would return nothing without an error: P18 must include `partially_refunded` payments and cap at amount minus already refunded, test first.

Reviews (A7) follows only after OQ9, in the same C → U → P order.

**Owner decision (replaces the UI-first consequence):** P1 and P1b are fixed before the release branch is cut. They run after U10, before U11. Test first against a real replica set; the Tester validates with `E2E_API=1`. The conditional database updates live in a repository file, not the controller.

**P1, one cancel per order.** Claim a paid or confirmed order with one conditional update on `cancellingAt` (a claim older than 5 minutes can be taken over). A second call meanwhile gets 409 `CANCEL_IN_PROGRESS`; a closed order is answered as today. The Stripe refund carries the idempotency key `cancel-<orderId>`; if it fails, release the claim and change nothing. `failOrder` only moves orders that are `pending_payment` or `failed`; if the order was paid in the meantime, cancel continues on the paid path.

**P1b, late payment.** Seats are held 15 minutes but the Stripe page stays open about 45, so late payments are normal. In `finalize`, inside the transaction: only a payment in `requires_action`, `failed` or `cancelled` can be applied (a refunded one never re-opens an order). Every item needs seats: convert its hold, or claim free seats with a conditional update. An expired or superseded (`failed`) order with seats free is confirmed. A `cancelled` order, or one without seats, is not revived: refund in Stripe (key `late-<paymentId>`, outside the transaction), mark the payment `refunded`, add a note to the order, email the guest, and record the event only after the refund succeeded so Stripe retries a failure.

**Changes after review of P1/P1b (c9209ef):**

- **No fixed idempotency keys.** Stripe saves the first answer under a key, 500s included, so a fixed key can stay stuck. Before refunding, list the payment's refunds in Stripe (leave out failed and canceled ones) and refund only what is missing; the key is unique per attempt. The order claim prevents concurrent cancels.
- **A replaced checkout cannot be paid.** A new checkout from the same cart marks the cart's older unpaid orders, pending or expired, as superseded and expires their Stripe sessions. A payment that still arrives for a superseded order is refunded, never confirmed.
- **Never supersede a paid checkout.** If expiring the old session fails, read the session: when Stripe says it is paid, leave that order unmarked so its webhook confirms it. A superseded order (`supersededAt`, status `failed`) is not a payment failure: P6 leaves it out of attention.
- **A confirmation removes only its own cart items** (matched by item id), not the whole cart.

**Board audit rulings (Tester, at `0f82263`).** Built in Stage U:

1. Dashboard departures get "Manifest", opened in place from the manifest endpoint (`bookings.read`), reusing the calendar's view.
2. "New tour" button and dialog for the required fields; the tour starts hidden.
3. Tours at desktop width is list plus panel; separate pages below that. The address still names the tour.
4. Settings "Changes" in the right column.
5. The dark title bar on phones, once, in the shell.
6. Customers: total and new this month, share returning, average spend per booking over 90 days. These can be computed, so the earlier "no headline figures" ruling was wrong for them; review rate stays out.

Omitted: bulk selection and bulk resend on the bookings list (single resend exists; a bulk email action is the owner's call).

**Calls confirmed at `dd207fd`.** The new-tour city list is the fixed one (Dubai, Abu Dhabi, Sharjah); P7 accepts the same values from `packages/shared`, and a new city is a code change until the owner asks for a list to edit. P19: average spend is money kept, divided by the bookings that money came from (unpaid pay-on-arrival and fully refunded bookings are left out of both); the sample figure is corrected then. Known, S4: narrowing the window below 1440 with the New tour dialog open over an open tour loses what was typed (read from the code, not tested).

## 5. Owner questions

| #    | Question                                                                                                             | Default if unanswered                                                                                                        |
| ---- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| OQ1  | Which staff roles, and who may refund, change prices, manage the team?                                               | Owner, Admin, Reservations, Finance, with the matrix on the `AdminTeam` board. No Driver role. Existing admins become Owner. |
| OQ2  | Must the admin be available in Arabic?                                                                               | English only.                                                                                                                |
| OQ3  | Two-step sign-in for staff who can refund?                                                                           | Not built. Recommended before real payments.                                                                                 |
| OQ4  | How do guests ask for a refund, and who approves late or partial refunds?                                            | No request queue. Staff cancel and choose the amount; Finance, Admin or Owner only; reason required.                         |
| OQ5  | May staff move a booking to another date, and what happens to a price difference?                                    | Not built. Cancel and rebook.                                                                                                |
| OQ6  | Do staff need to create bookings (WhatsApp, phone), and how are they paid?                                           | Not built.                                                                                                                   |
| OQ7  | Tax invoices: confirm legal name, TRN and required content.                                                          | No invoice download.                                                                                                         |
| OQ8  | Are pay links, payouts and disputes needed inside the admin?                                                         | Not built; link to Stripe.                                                                                                   |
| OQ9  | Reviews: on-site only, or import Google/Tripadvisor/GetYourGuide? Who moderates, and may negative reviews be hidden? | Nothing built until answered.                                                                                                |
| OQ10 | Promo and price rules: stacking with season rules, first-booking checks by email and phone, "was" prices?            | One code per order, applied after price rules; first booking matched by email; no "was" prices.                              |
| OQ11 | Partners: approval criteria, commission or net rates, invoicing terms, do they get logins?                           | Approve or reject and record only. No commission, invoices or logins.                                                        |
| OQ12 | Capacity: per tour, per package or shared across departures? Who can oversell?                                       | Per package and slot as today. No overselling.                                                                               |
| OQ13 | Customer data: retention period, who may export, is marketing consent collected?                                     | Export for Owner and Admin, audited. No automatic deletion. No marketing.                                                    |
| OQ14 | Drivers, vehicles, pickup board, driver app: in scope?                                                               | Not in Phase 2.                                                                                                              |
| OQ15 | External channels (GetYourGuide, Viator) and a WhatsApp inbox: needed? Which provider?                               | Not built. Source shows Website only.                                                                                        |
| OQ16 | "Reports", "Add-ons" and "Pickups and fleet" have no boards. Do you want designs?                                    | Add-ons are edited inside each tour; the others are not in the menu.                                                         |
| OQ17 | May an extra (add-on) be free, at AED 0?                                                                             | Yes, as the current admin API already allows.                                                                                |
| OQ18 | VAT in the payments export: refunds negative, nothing for money not collected (including pay-on-arrival still due)?  | Yes; to be confirmed by the accountant.                                                                                      |

---

## 6. Security

- Every `/admin` route: authenticated, staff, active, with an explicit permission. A test walks all routes and fails on any route without one (A0-T3), so new endpoints cannot slip through.
- Role and active flag read from the database on each admin request; role changes and deactivation revoke refresh tokens.
- Audit log: actor, action, entity, before/after for money, prices, roles and settings; exports and refunds included. Append-only: no edit or delete endpoint. Never log passwords, tokens or card data.
- Cross-site requests: cookies are `SameSite=Lax` and HTTP-only, CORS is restricted to `WEB_ORIGIN`. Add an `Origin` check on admin mutations (part of A0-T2).
- Rate limits stay global; stricter limits on invite, export and refund.
- Validation: DTOs with whitelist on all new endpoints; escape regex in search; neutralise CSV formulas.
- Secrets only in environment variables. The seeded admin password default is already rejected in production; change `ADMIN_EMAIL` and `ADMIN_PASSWORD` before launch.
- Admin pages: `noindex`, no customer data in URLs (customer detail uses an id, not the email, in the web route).

---

## 7. Size

F 15, C 9, U 28, P about 50 after splitting. **About 100 tasks** (the earlier estimate of 64 did not include the contract stage, the mock layer, splitting the console, or the layered API files). Reviews are extra. Fix rounds are not counted.

## 8. Risks

- UI first: a screen may assume something the data cannot give. The contract review in stage C is the guard; a contract change in stage P needs the Tech Lead.
- P1, P15 and P18 change code that takes money. Each needs the full storefront `@api` suite.
- Mock screens can be mistaken for working ones. The banner, the production build refusal and the registry are mandatory.
- Boards assume operational data (drivers, channels, reviews) that the business may not have (OQ9, OQ14, OQ15).
