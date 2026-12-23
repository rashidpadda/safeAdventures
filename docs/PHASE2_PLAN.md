# Phase 2 plan: admin panel

Branch: `claude/admin-panel-phase2` (from `5591a52`). No merge into `main` or `claude/funny-faraday-fe8oxq`, no PR.
Status: **draft for owner approval. No task goes to the Developer until the owner approves.**
Boards: `docs/design/boards/Admin*.dc.html` (18). The boards win on layout. They do **not** win on data: their names, numbers and claims are sample content and are never copied into code.
Companion: `docs/PHASE2_NOTES.md`, `docs/IMPLEMENTATION_PLAN.md` section 8.

---

## 1. Current state

### 1.1 Web

One page, `/[locale]/admin`, renders `components/admin-console.tsx` (1077 lines) with seven tabs held in React state (no URLs).

| Tab today | Component | Board in Phase 2 | Verdict |
|---|---|---|---|
| Bookings (summary, list, cancel) | `AdminView` in `account-panels.tsx` | Dashboard, Bookings, Booking | Rebuild |
| Products | `ProductsTab`, `ProductEditor` | Tours | Keep the save logic, rebuild the screens |
| Services (categories) | `ServicesTab` | none | Keep, move to its own route |
| Home content | `admin-home-content.tsx` | none | Keep, move |
| Website text | `admin-text.tsx` | none | Keep, move |
| Journal | `admin-journal.tsx` | none | Keep, move |
| Site | `SiteTab` | Settings | Restyle and extend |

**Services, Home content, Website text and Journal have no board but are working features.** They stay, under a "Content" group in the sidebar. Dropping any of them would be a regression.

Admin calls use plain `fetch`, so they fail once the 15-minute access cookie expires. `lib/session.ts` (`authFetch`) from Phase 1 is not used here.

### 1.2 API (`/v1/admin/*`, guard: `JwtAuthGuard` + `RolesGuard`, role `admin`)

| Exists | Notes from reading the code |
|---|---|
| `GET summary` | Today only. Counts by booking date, not trip date. |
| `GET orders` | Newest 100. No search, filter, paging or detail. |
| `POST orders/:id/cancel` | Admin cancel always refunds the full total. No amount, no reason. |
| `POST orders/:id/notes` | Audited. |
| `GET products`, `GET audit` | Audit: last 50, no filter. |
| `GET/PATCH/DELETE catalog/products[/:id]`, `POST …/duplicate` | Hand validation, soft delete. **No create.** Only base (priority 0) prices are editable. |
| `GET/PATCH catalog/categories[/:id]` | |
| `GET/PUT site`, `GET/POST/PATCH/DELETE posts`, `POST assets` | Photos stored in MongoDB, 3 MB limit. |

Public data that admin screens will read: `PartnerApplication` (status `pending`, no admin endpoint), `ContactMessage` (no admin endpoint), `Promo` (seed only), `Inventory` and `Hold` (no admin endpoint), `Payment`, `Voucher`, `NewsletterSubscriber`.

### 1.3 Defects found while planning (from code, **not reproduced**; fix test-first)

1. **Double cancel race.** `booking.cancel` refunds, then updates inventory and status, with no lock and no Stripe idempotency key. Two simultaneous calls can both try to refund and both release seats. (Task A2-T4.)
2. **Revenue overstated.** `summary` sums orders with status `confirmed`, which includes unpaid pay-on-arrival bookings. (Task A1-T1.)
3. **Stale role.** `RolesGuard` trusts the role in the token, so a removed admin keeps access for up to 15 minutes. (Task A0-T2.)
4. A Stripe payment whose stored reference is not a `pi_…` intent is marked refunded with no Stripe call. Rare path; A6-T2 makes it fail loudly.

### 1.4 What the boards show that does not exist at all

Drivers, vehicles, assignment and check-ins ("Pickups late", "Assign vehicle", "Driver app"); WhatsApp inbox; external reviews (Google, Tripadvisor, GetYourGuide); external sales channels; two-step sign-in; manual "New booking"; "Change date"; tax invoice; pay links; disputes and payouts; "Reports", "Add-ons" and "Pickups and fleet" nav items (**no boards**); global search; notifications.

Rule for the build: **a control that has no working backend is not rendered.** No dead buttons, no sample numbers. Each omission is listed in the release checklist.

---

## 2. Technical decisions

- **Routes:** `/[locale]/admin/<module>`, one layout with sidebar and top bar. Components in `components/admin/<module>/`.
- **Language:** English, left-to-right, also under `/ar/admin` (see OQ2). Strings live in one typed file per module, not in `messages/*.json`.
- **API:** one controller per module in `apps/api/src/admin/`, each with a DTO (validated, Swagger). Shared types in `packages/shared/src/admin.ts`.
- **Lists:** `?q&page&pageSize(≤100)&sort` in, `{ items, total, page, pageSize }` out.
- **Money:** integer minor units + currency. **Dates:** Gulf time (`Asia/Dubai`) for "today", trip date and day grouping.
- **Permissions:** a pure map `can(staffRole, permission)` in `packages/shared`; the API enforces it, the web only hides.
- **Tests:** every API task writes the failing spec first (`apps/api/src/e2e/admin-*.spec.ts`). Web: Playwright with mocked `/v1/admin/*`, plus `@api` flows the coordinator runs.
- **Environment limit:** the team's sessions cannot run the API (MongoDB download blocked); the coordinator runs API and `@api` tests. An API task is done only after that run passes. Fixing the block in the environment would remove this bottleneck.
- **Task size:** ≤3 files, one commit. A new controller also touches `app.module.ts`, which counts.

Permissions: `bookings.read`, `bookings.write`, `refunds.issue`, `catalog.write`, `pricing.write`, `partners.manage`, `reports.read`, `content.write`, `team.manage`, `settings.write`.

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

Paths below are under `/v1/admin`. "new" means the endpoint does not exist.

### A0 Shell and kit
Boards: the sidebar and top bar of every desktop board; the bottom bar of the Mobile boards.
API: `GET me` (new) → `{ id, name, email, staffRole, permissions[] }`; staff.
Data: `User.staffRole` (`owner|admin|reservations|finance`, default `owner` for existing admins).

| Task | Files | Content |
|---|---|---|
| T1 | `shared/src/admin.ts`, `shared/src/admin.test.ts`, `shared/src/index.ts` | Permission map and shared types, test first |
| T2 | `api/e2e/admin-auth.spec.ts`, `auth/auth.guard.ts`, `schemas.ts` | `StaffGuard` + `@Can()`: reads role and active flag from the database |
| T3 | `admin/admin.controller.ts`, `api/e2e/admin-auth.spec.ts` | `GET me`; a test that walks **every** registered `/admin` route and asserts 401 anonymous, 403 customer |
| T4 | `web/lib/admin-fetch.ts`, `lib/admin-fetch.test.ts` | On `authFetch`: typed errors, list params |
| T5 | `admin/layout.tsx`, `components/admin/shell.tsx`, `components/admin/nav.ts` | Sidebar, top bar, mobile bar, access states; storefront header and footer hidden |
| T6 | `components/admin/ui/table.tsx`, `ui/card.tsx`, `ui/status-pill.tsx` | Kit |
| T7 | `components/admin/ui/filters.tsx`, `ui/pager.tsx`, `ui/dialog.tsx` | Kit |
| T8 | `admin/content/{services,home,text}/page.tsx` | Move three tabs to routes, unchanged |
| T9 | `admin/content/journal/page.tsx`, `admin/settings/page.tsx`, `components/admin/legacy-site-tab.tsx` | Move Journal and Site |
| T10 | `admin/tours/page.tsx`, `admin/bookings/page.tsx`, `admin/page.tsx` | Move Products and Bookings; `/admin` becomes the dashboard route; old console retired |

T8 to T10 are under-counted: the Services, Products and Site tabs are functions inside `admin-console.tsx`, so each also needs an extracted component file and an edit to the console. They will be split into more tasks (roughly four to six extra) before hand-over, to keep the 3-file limit.

Acceptance: C; every old tab works at its new URL (the Tester saves one change in each); deep links survive reload.

### A1 Dashboard and Today
Boards: `AdminDashboard`, `AdminTodayMobile`.
API (new):
- `GET dashboard?date=YYYY-MM-DD` → `{ revenueMinor, revenueSameDayLastWeekMinor, newBookings, bySource[], guestsToday, departures:[{ time, productId, title, variant, guests, booked, capacity }], refundsMinor, refundsCount, attention:[{ type:'payment_failed'|'no_pickup'|'partner_application', orderId?, reference?, text }] }`; `bookings.read`; money fields only with `reports.read`.
- `GET reports/tours?from&to` → `[{ productId, title, bookings, guests, revenueMinor, fillRate }]`; `reports.read`.

Omitted: live check-in status, late pickups, cars and drivers, WhatsApp chats, reviews (until A7), day-sheet PDF, "New booking".

| Task | Files | Content |
|---|---|---|
| T1 | `api/e2e/admin-dashboard.spec.ts`, `admin/dashboard.controller.ts`, `app.module.ts` | `GET dashboard`; revenue = money actually collected (defect 2) |
| T2 | `api/e2e/admin-dashboard.spec.ts`, `admin/dashboard.controller.ts`, `admin/dashboard.dto.ts` | `GET reports/tours` |
| T3 | `admin/page.tsx`, `components/admin/dashboard/kpis.tsx`, `dashboard/departures.tsx` | |
| T4 | `dashboard/attention.tsx`, `dashboard/tours-table.tsx`, `dashboard/sources.tsx` | |
| T5 | `admin/today/page.tsx`, `dashboard/today.tsx` | Mobile Today |

Acceptance: C; figures equal a hand count on seeded data including one pay-on-arrival and one refund; a day with no departures renders. Depends: A0.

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

| Task | Files | Content |
|---|---|---|
| T1 | `api/e2e/admin-orders.spec.ts`, `admin/orders.controller.ts`, `app.module.ts` | Paged, filtered list; old routes move here |
| T2 | `admin/orders.dto.ts`, `admin/orders.controller.ts`, `api/e2e/admin-orders.spec.ts` | Detail |
| T3 | `admin/orders.controller.ts`, `notifications/mail.service.ts`, `api/e2e/admin-orders.spec.ts` | CSV (formula-injection safe) and resend voucher |
| T4 | `api/e2e/admin-cancel.spec.ts`, `commerce/booking.service.ts`, `schemas.ts` | Single-flight cancel, idempotency key, reason and refund amount (defect 1); customer cancel behaviour unchanged |
| T5 | `admin/orders.controller.ts`, `admin/orders.dto.ts`, `api/e2e/admin-orders.spec.ts` | Pickup edit and new cancel body |
| T6 | `admin/bookings/page.tsx`, `components/admin/bookings/list.tsx`, `bookings/filters.tsx` | List and tabs |
| T7 | `admin/bookings/[id]/page.tsx`, `bookings/detail.tsx`, `bookings/activity.tsx` | Detail |
| T8 | `bookings/actions.tsx`, `bookings/cancel-dialog.tsx` | Resend, pickup, note, cancel with refund preview |
| T9 | `bookings/detail-mobile.tsx`, `bookings/detail.tsx` | Mobile detail |

Acceptance: C; search by reference, name, phone; tab counts equal filtered totals; two parallel cancels give one refund; refund cannot exceed what was paid; CSV opens with non-Latin names intact. Depends: A0.

### A3 Tours and pricing
Board: `AdminTours`.
API: existing catalog endpoints; `POST catalog/products` (new, creates **hidden**); `PATCH catalog/products/:id` extended with `itinerary, whatToBring, faqs, pickupZones, cancellation, seo`; `…/variants` and `…/addons` create, update, deactivate (new); `…/price-rules` CRUD (new): `{ paxType, amountMinor|percent, dateFrom?, dateTo?, weekdays?, leadDays?, priority, active }`; `catalog.write`, prices need `pricing.write`.
Data: price-rule conditions the shared pricing engine lacks (lead time, percent) are added **in `packages/shared` first, test-first**, because checkout uses the same engine.
Omitted: review counts until real, "Was AED" strike prices (needs legal basis, OQ10).

| Task | Files | Content |
|---|---|---|
| T1 | `api/e2e/admin-catalog.spec.ts`, `admin/admin-catalog.controller.ts` | Create product |
| T2 | same two files | Extra content fields |
| T3 | `api/e2e/admin-variants.spec.ts`, `admin/variants.controller.ts`, `app.module.ts` | Packages and add-ons |
| T4 | `shared/src/pricing.ts`, `shared/src/pricing.test.ts` | Percent and lead-time rules; existing totals unchanged |
| T5 | `api/e2e/admin-pricing.spec.ts`, `admin/pricing.controller.ts`, `app.module.ts` | Price rules |
| T6 | `admin/tours/page.tsx`, `components/admin/tours/list.tsx`, `tours/header.tsx` | |
| T7 | `tours/details-tab.tsx`, `tours/inclusions-tab.tsx`, `tours/photos-tab.tsx` | |
| T8 | `tours/pricing-tab.tsx`, `tours/rules.tsx`, `tours/addons.tsx` | |
| T9 | `tours/seo-tab.tsx`, `tours/save-bar.tsx`, `tours/preview.ts` | Arabic and SEO, unsaved-changes bar |

Acceptance: C; a saved price shows on the storefront quote; an order already placed keeps its price; the TC totals in `docs/TEST_CASES.md` are unchanged with no new rules; a new product is invisible until published. Depends: A0.

### A4 Calendar and availability
Boards: `AdminCalendar`, `AdminCalendarMobile`.
API (new): `GET availability?productId&month` → days `{ date, closed, reason?, slots:[{ variantId, slot, capacity, booked, held }] }`; `PUT availability/:date` `{ productId, closed?, reason?, slots?:[{variantId,slot,capacity}] }`; `POST availability/close` `{ productId?, from, to, reason }`; `GET availability/:date/manifest`. `catalog.write`; manifest `bookings.read`.
Data: `Inventory.note`, `Inventory.partnerHold`; `closed` uses the existing `blocked`.
Rules: capacity never below booked + held; inventory changes in a transaction; closing a day does **not** cancel bookings, it lists them.

| Task | Files | Content |
|---|---|---|
| T1 | `api/e2e/admin-availability.spec.ts`, `admin/availability.controller.ts`, `app.module.ts` | Read month and day |
| T2 | `admin/availability.controller.ts`, `admin/availability.dto.ts`, `api/e2e/admin-availability.spec.ts` | Write, close, guards |
| T3 | same three | Manifest |
| T4 | `admin/calendar/page.tsx`, `components/admin/calendar/month.tsx`, `calendar/day-panel.tsx` | |
| T5 | `calendar/close-dialog.tsx`, `calendar/mobile.tsx`, `calendar/manifest.tsx` | |

Acceptance: C; a closed date cannot be booked on the storefront; lowering capacity below bookings is refused with a message; month and week views agree. Depends: A0, A3 (variants).

### A5 Customers and partners
Boards: `AdminCustomers`, `AdminPartners`.
API (new): `GET customers?q&segment&page` → grouped by email from orders and accounts `{ email, name, phone, bookings, spendMinor, lastTrip, nextTrip, source, marketingOptIn:null }`; `GET customers/:email`; `GET customers/export.csv`; `GET partners/applications`; `POST partners/applications/:id/{approve|reject|ask}`. `bookings.read`; partner actions `partners.manage`; export audited.
Data: `PartnerApplication.status|decidedBy|decidedAt|note`; new `Partner { company, email, type, commissionPct?, active }`.
Omitted: country, review rate, tags, segments messaging, partner revenue, invoices, logins (no partner bookings exist yet: OQ11).

| Task | Files | Content |
|---|---|---|
| T1 | `api/e2e/admin-customers.spec.ts`, `admin/customers.controller.ts`, `app.module.ts` | List, detail, export |
| T2 | `api/e2e/admin-partners.spec.ts`, `admin/partners.controller.ts`, `app.module.ts` | Applications and decisions |
| T3 | `schemas.ts`, `models.module.ts`, `api/e2e/admin-partners.spec.ts` | `Partner` record on approval |
| T4 | `admin/customers/page.tsx`, `components/admin/customers/list.tsx`, `customers/detail.tsx` | |
| T5 | `admin/partners/page.tsx`, `components/admin/partners/applications.tsx`, `partners/list.tsx` | |

Acceptance: C; one person with several orders appears once; approve is idempotent. Depends: A0, A2.

### A6 Payments and refunds
Boards: `AdminPayments`, `AdminRefundsMobile`.
API (new): `GET payments?type&status&from&to&page` → `{ when, reference, guest, provider, type, amountMinor, status }` plus totals; `GET payments/export.csv` (VAT columns); `GET refund-requests`; `POST refund-requests/:id/{approve|decline}`; `POST orders/:id/refunds` `{ amountMinor, reason }` partial refund. `reports.read`; money actions `refunds.issue`.
Data: new `Refund { orderId, amountMinor, reason, actorId, providerRefundId, status }`; `RefundRequest` only if OQ4 says guests request refunds.
Omitted: payout, disputes, card brand and last 4, pay links (need Stripe data: OQ8). "Open Stripe" is a plain link.

| Task | Files | Content |
|---|---|---|
| T1 | `api/e2e/admin-payments.spec.ts`, `admin/payments.controller.ts`, `app.module.ts` | List, totals, export |
| T2 | `api/e2e/admin-refunds.spec.ts`, `commerce/booking.service.ts`, `schemas.ts` | Refund ledger, partial refunds, fail loudly (defect 4) |
| T3 | `admin/payments.controller.ts`, `admin/payments.dto.ts`, `api/e2e/admin-refunds.spec.ts` | Refund endpoint |
| T4 | `admin/payments/page.tsx`, `components/admin/payments/table.tsx`, `payments/totals.tsx` | |
| T5 | `payments/refund-dialog.tsx`, `payments/mobile.tsx` | Mobile refunds |
| T6 (only if OQ4) | request endpoint, its spec, queue UI | Split before start |

Acceptance: C; the sum of refunds never exceeds the payment; a failed Stripe call leaves status unchanged and shows the error; totals match the list. Live Stripe refunds are **not verifiable** until test keys exist. Depends: A0, A2.

### A7 Reviews
Boards: `AdminReviews`, `AdminReviewsMobile`.
**Blocked by OQ9.** The boards aggregate Google, Tripadvisor and GetYourGuide; no connection or data exists.
Default if approved: on-site reviews from guests with a completed booking, moderated in admin, with a public reply. No external sources.
API (new): `POST reviews` (guest, reference + email), `GET reviews?status&stars&productId`, `PATCH reviews/:id` `{ status, reply }`; `content.write`.
Data: `Review { orderId, productId, rating 1–5, text, locale, status, reply }`, one per order item.

| Task | Files | Content |
|---|---|---|
| T1 | `api/e2e/admin-reviews.spec.ts`, `content/reviews.controller.ts`, `app.module.ts` | Submit |
| T2 | `admin/reviews.controller.ts`, `app.module.ts`, `api/e2e/admin-reviews.spec.ts` | Moderate and reply |
| T3 | `schemas.ts`, `models.module.ts` | Model (done before T1) |
| T4 | `admin/reviews/page.tsx`, `components/admin/reviews/list.tsx`, `reviews/reply.tsx` | |
| T5 | `reviews/mobile.tsx` | |

Showing reviews on the storefront and a "write a review" page are **extra scope**, planned only after OQ9.

### A8 Promo codes
Boards: `AdminPromos`, `AdminPromosMobile`.
API (new): `GET/POST promos`, `PATCH promos/:id` (pause, edit), `GET promos/stats?days`; `pricing.write`.
Data: `Promo.active`, `productSlugs[]`, `perGuestLimit`, `firstBookingOnly`, `minPax`; redemption checks move into `packages/shared`, test-first.
Note: today a usage limit is counted at payment and checked when the code is applied; A8-T1 tests whether the limit can be overrun.

| Task | Files | Content |
|---|---|---|
| T1 | `shared/src/promo.ts`, `shared/src/promo.test.ts`, `shared/src/index.ts` | Rules |
| T2 | `commerce/booking.service.ts`, `schemas.ts`, `api/e2e/promo-rules.spec.ts` | Enforce at apply **and** checkout |
| T3 | `api/e2e/admin-promos.spec.ts`, `admin/promos.controller.ts`, `app.module.ts` | CRUD and stats |
| T4 | `admin/promos/page.tsx`, `components/admin/promos/list.tsx`, `promos/editor.tsx` | |
| T5 | `promos/mobile.tsx` | |

Acceptance: C; existing codes behave as before; a paused code is refused; limits hold under parallel checkouts. Depends: A0.

### A9 Team and settings
Boards: `AdminTeam`, `AdminSettings`.
API (new): `GET team`, `POST team/invite` `{ email, name, staffRole }` (reuses the set-password link), `PATCH team/:id` `{ staffRole, active }`; `team.manage`. `PUT site` extended with legal name, licence, DTCM, TRN, address, support hours, booking pause; `settings.write`. `GET audit?entity&actor&page`.
Data: `User.active`, `invitedAt`; site settings fields (shared schema).
Rules: the last owner cannot be removed or demoted; nobody changes their own role; deactivating revokes the refresh token.
Omitted: driver app, two-step sign-in (OQ3), editable role matrix (fixed in code), integrations, messages, logo upload.
Effect on the storefront: saved licence, TRN and address replace the Phase 1 bracket placeholders.

| Task | Files | Content |
|---|---|---|
| T1 | `api/e2e/admin-team.spec.ts`, `admin/team.controller.ts`, `app.module.ts` | Team |
| T2 | `shared/src/site.ts`, `shared/src/site.test.ts`, `admin/admin-catalog.controller.ts` | Settings fields |
| T3 | `web/lib/placeholders.ts`, `lib/placeholders.test.ts`, `components/site-settings.tsx` | Real values replace placeholders |
| T4 | `commerce/booking.service.ts`, `api/e2e/booking-pause.spec.ts` | "Pause online booking" |
| T5 | `admin/team/page.tsx`, `components/admin/team/list.tsx`, `team/invite.tsx` | |
| T6 | `admin/settings/page.tsx`, `components/admin/settings/business.tsx`, `settings/booking.tsx` | |

Acceptance: C; each role sees only what the matrix allows (table-driven test for all four); a deactivated user is refused on the next request. Depends: A0.

---

## 4. Order of work

1. **A0** shell, guards, kit.
2. **A2** bookings (daily operations; also fixes the cancel race).
3. **A1** dashboard. It reuses A2 data.
4. **A3** tours and pricing.
5. **A9** team and settings (replaces the placeholders; enables non-admin staff).
6. **A4** calendar.
7. **A8** promos, then **A6** payments, then **A5** customers and partners.
8. **A7** reviews, only after OQ9.

This keeps your recommended start (A0, then A1/A2/A3) with A2 before A1. None of A1 to A3 can be done on existing APIs alone: the list, detail and dashboard endpoints are new.

Can ship on the defaults, without an owner answer: A0, A1, A2, A3, A4, A9, and the parts of A5, A6, A8 marked above. **Cannot:** A7.
Each module ships on its own: build → coordinator API run → Tester PASS → next.

---

## 5. Owner questions

| # | Question | Default if unanswered |
|---|---|---|
| OQ1 | Which staff roles, and who may refund, change prices, manage the team? | Owner, Admin, Reservations, Finance, with the matrix on the `AdminTeam` board. No Driver role. Existing admins become Owner. |
| OQ2 | Must the admin be available in Arabic? | English only. |
| OQ3 | Two-step sign-in for staff who can refund? | Not built. Recommended before real payments. |
| OQ4 | How do guests ask for a refund, and who approves late or partial refunds? | No request queue. Staff cancel and choose the amount; Finance, Admin or Owner only; reason required. |
| OQ5 | May staff move a booking to another date, and what happens to a price difference? | Not built. Cancel and rebook. |
| OQ6 | Do staff need to create bookings (WhatsApp, phone), and how are they paid? | Not built. |
| OQ7 | Tax invoices: confirm legal name, TRN and required content. | No invoice download. |
| OQ8 | Are pay links, payouts and disputes needed inside the admin? | Not built; link to Stripe. |
| OQ9 | Reviews: on-site only, or import Google/Tripadvisor/GetYourGuide? Who moderates, and may negative reviews be hidden? | Nothing built until answered. |
| OQ10 | Promo and price rules: stacking with season rules, first-booking checks by email and phone, "was" prices? | One code per order, applied after price rules; first booking matched by email; no "was" prices. |
| OQ11 | Partners: approval criteria, commission or net rates, invoicing terms, do they get logins? | Approve or reject and record only. No commission, invoices or logins. |
| OQ12 | Capacity: per tour, per package or shared across departures? Who can oversell? | Per package and slot as today. No overselling. |
| OQ13 | Customer data: retention period, who may export, is marketing consent collected? | Export for Owner and Admin, audited. No automatic deletion. No marketing. |
| OQ14 | Drivers, vehicles, pickup board, driver app: in scope? | Not in Phase 2. |
| OQ15 | External channels (GetYourGuide, Viator) and a WhatsApp inbox: needed? Which provider? | Not built. Source shows Website only. |
| OQ16 | "Reports", "Add-ons" and "Pickups and fleet" have no boards. Do you want designs? | Add-ons are edited inside each tour; the others are not in the menu. |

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

Listed tasks: A0 10, A1 5, A2 9, A3 9, A4 5, A5 5, A6 5 (+1 optional), A7 5, A8 5, A9 6. **Total 64, plus 1 optional.** A7 (5) waits for OQ9.
Relative size: A2, A3 large; A0, A6 medium-large; A1, A4, A9 medium; A5, A7, A8 small-medium.
Phase 1 needed extra fix rounds after most modules; expect the same here. The count does not include them.

## 8. Risks

- The team cannot run the API locally, so server bugs are found only at the coordinator's run.
- A2-T4, A6-T2, A8-T2 and A3-T4 change code that takes money. Each needs the full storefront `@api` suite, not only admin tests.
- Changing `GET orders` to a paged shape breaks the old bookings tab; A0-T10 and A2-T1 are released together.
- Boards assume operational data (drivers, channels, reviews) that the business may not have. Answer OQ9, OQ14 and OQ15 before expecting those screens.
