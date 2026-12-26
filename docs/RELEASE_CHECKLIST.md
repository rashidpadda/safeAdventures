# Release checklist

Facts only, for the owner. Nothing here is a decision: each line says what is in the code now and what is waiting for an answer. Generated from the repository at the end of Phase 1; regenerate the placeholder lists with the commands in each section.

## 1. Feature flags and switches

| Name                              | Where                                                        | Default now                                                                                                   |
| --------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CART_UPSELLS`        | `apps/web/src/components/cart-checkout.tsx`, `UPSELLS_ON`    | off (`'true'` turns the cart upsell row on; build-time env)                                                   |
| `NEXT_PUBLIC_TRADE_LOGIN_ENABLED` | `apps/web/src/content/pages/trade.ts`, `TRADE_LOGIN_ENABLED` | off (`'true'` shows the Partner log in button, the Already a partner card and `/trade/login`; build-time env) |
| `ORDER_EMAIL_SENT`                | `apps/web/src/content/desert.ts`, `ORDER_EMAIL_SENT`         | `false` (the order page says the voucher is ready to download instead of promising an email)                  |
| `PRODUCT_EXTRA_PHOTOS`            | `apps/web/src/content/desert.ts`, `PRODUCT_EXTRA_PHOTOS`     | `{}` (no extra gallery photos beyond the product's own)                                                       |
| `COMPARE_MAX`                     | `apps/web/src/content/desert.ts`, `COMPARE_MAX`              | `6` (most products the compare table accepts)                                                                 |
| `FAQ_HOME`                        | `apps/web/src/content/desert.ts`, `FAQ_HOME`                 | `[0, 1, 2, 3, 6]` (built-in FAQ items shown on the home page when the admin has none)                         |
| `LEGAL_UPDATED`                   | `apps/web/src/content/pages/legal.ts`, `LEGAL_UPDATED`       | `null` (no "Last updated" line on legal pages until a real ISO date is set)                                   |
| `THROTTLE_LIMIT`                  | `apps/api/src/config/env.ts`, env `THROTTLE_LIMIT`           | `180` requests per minute per client (`.env.example` sets `10000` for e2e and dev only)                       |

Trade login: switch on with `NEXT_PUBLIC_TRADE_LOGIN_ENABLED=true` at build; verify manually: `/trade/login`, the hero button and the Already a partner card appear.

### Environment variables that change behaviour

Facts from the code. "Default now" is what runs when the variable is not set; "Before release" says what the code needs or does, not a decision.

| Variable                                               | Read in                                                                    | Default now                                                                            | Before release                                                                                                                                                                                                                              |
| ------------------------------------------------------ | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` (web, build time)        | `apps/web/next.config.ts`, `src/lib/site.ts`                               | `971508343662` (set in `next.config.ts` when unset; `.env.example` has the same value) | WhatsApp buttons, help cards and contact items use this number unless site settings hold another; with an empty number they are hidden                                                                                                      |
| `NEXT_PUBLIC_SITE_URL` (web, build time)               | `next.config.ts`, `app/robots.ts`, `app/sitemap.ts`, `[locale]/layout.tsx` | `http://localhost:3000`                                                                | Sitemap, robots and canonical/metadata URLs point at this value                                                                                                                                                                             |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (web, build time) | `next.config.ts`                                                           | empty                                                                                  | Needed with Stripe live                                                                                                                                                                                                                     |
| `API_URL`, `API_INTERNAL_URL` (web, server)            | `apps/web/src/lib/api-url.ts`                                              | `http://127.0.0.1:4000`                                                                | Address the web server uses to reach the API                                                                                                                                                                                                |
| `PAYMENT_PROVIDER` (API)                               | `apps/api/src/commerce/booking.service.ts`                                 | `auto`                                                                                 | `auto` picks Stripe when `STRIPE_SECRET_KEY` is set, otherwise the dev adapter, and in production without Stripe falls back to pay on arrival; `dev` never runs in production (becomes pay on arrival); `telr` is refused (`TELR_NOT_LIVE`) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (API)     | `apps/api/src/config/env.ts`                                               | empty                                                                                  | Needed for card payments                                                                                                                                                                                                                    |
| `SMTP_HOST`, `SMTP_PORT`, `EMAIL_FROM` (API)           | `apps/api/src/config/env.ts`                                               | `127.0.0.1`, `1025`, `safeAdventures <bookings@safeadventures.test>`                   | Voucher and password-reset emails; with SMTP unreachable the email is written to `apps/api/storage/outbox` instead                                                                                                                          |
| `SEED_ON_BOOT` (API)                                   | `apps/api/src/config/env.ts`                                               | `true`                                                                                 | Seeds the sample catalog and the admin user on boot                                                                                                                                                                                         |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` (API)                  | `apps/api/src/config/env.ts`                                               | `admin@safeadventures.test`, `SafeAdmin!2026`                                          | Production start is refused while `ADMIN_PASSWORD` is the default                                                                                                                                                                           |
| `WEB_ORIGIN` (API)                                     | `apps/api/src/config/env.ts`                                               | `http://localhost:3000`                                                                | Used in the password-reset link                                                                                                                                                                                                             |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (API)        | `apps/api/src/config/env.ts`                                               | `dev-access-secret-change-me`, `dev-refresh-secret-change-me`                          | Production start is refused while either starts with `dev-`                                                                                                                                                                                 |
| `CUSTOMER_ID_SECRET` (API)                             | `apps/api/src/config/env.ts`                                               | development value                                                                      | Required in production: the API does not start without its own value. Set once and keep it                                                                                                                                                  |
| `PROXY_SHARED_SECRET` (web and API)                    | `apps/api/src/config/env.ts`, `apps/web/src/app/v1/[...path]/route.ts`     | empty                                                                                  | Same value, 16+ characters, on both services, or all visitors share one rate limit                                                                                                                                                          |
| `MONGO_MEMORY`, `MONGO_URI` (API)                      | `apps/api/src/config/env.ts`                                               | `true` (in-memory database)                                                            | Production start is refused while `MONGO_MEMORY=true`                                                                                                                                                                                       |

The API refuses to start with `NODE_ENV=production` when `MONGO_MEMORY=true`, when a JWT secret starts with `dev-`, or when `ADMIN_PASSWORD` is the default (`superRefine` in `apps/api/src/config/env.ts`).

**Purge old logs and clear stored refresh tokens: not applicable.** API logs used to hold session tokens (fixed in `778abd1` and `b2a0e8d`), but the owner confirms the site has never been deployed live, so no production logs exist.

## 2. Values still missing (hidden on the site until filled)

Owner decision (docs/UI_AUDIT.md B-01): an element whose value is still a bracket token is **not rendered**. Nothing is invented. When the real value is filled in, the element appears.

| Token(s)                                                                | Hidden meanwhile                                        | Fill it in                                                       |
| ----------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------- |
| `[DTCM NO.]`, `[TRN]`, `[OFFICE ADDRESS]`                               | Footer licence lines; licence number on Why us / Safety | `BUSINESS_VALUES` in `apps/web/src/lib/placeholders.ts`          |
| `[LICENCE NO.]`                                                         | Not used on any page                                    | `BUSINESS_VALUES`                                                |
| `[RATING]`, `[REVIEW COUNT]`                                            | Home rating line and summary; listing rating            | `apps/web/src/content/home-placeholders.ts`, `messages/*.json`   |
| `[GUEST NAME]`, `[TRIP]`, `[REVIEW QUOTE]`                              | Home review cards (the section, if nothing is left)     | `SAMPLE_REVIEWS`: replace each whole entry with a real review    |
| `[GUESTS]`, `[YEAR]`                                                    | Listing header guests figure                            | `category.header` in `apps/web/messages/en.json` and `ar.json`   |
| `[YEARS]`, `[SUPPORT HOURS]` (and `[GUESTS]`, `[RATING]`)               | Why us figures                                          | `HOME_PLACEHOLDERS`, `WHY_US_STATS` in `content/pages/why-us.ts` |
| `[PARTNERS]`, `[COMMISSION]`, `[APPROVAL TIME]`                         | Trade figures, and any sentence that mentions them      | `TRADE_CLAIMS` in `apps/web/src/content/pages/trade.ts`          |
| `[GROUP SIZE]`, `[INVOICING TERMS]`, `[REPLY TIME]`, `[WHATSAPP HOURS]` | The trade sentences that mention them                   | `TRADE_CLAIMS`                                                   |

`apps/web/e2e/placeholders.spec.ts` fails if a token shows on the main pages. Unconfirmed **claims** without a token are still shown and marked `data-placeholder` (see section 3); regenerate that list with `grep -rnc data-placeholder apps/web/src --include=*.tsx --include=*.ts`.

## 3. Verify before release (plan section 9b)

- Why us / Safety: named trip lead, first aid in every car, cars checked daily, drivers with 5+ years, weather policy (move or refund), every car on GPS, evening timeline times, "not for everyone" list (Q32).
- Home and category: audience tags and hero tab mapping (Q20), "free cancellation 24 to 72 h" wording (Q16).
- Legal pages: current short texts only; board legal text unapproved (Q31). No "Last updated" line until the owner gives a real date (`LEGAL_UPDATED` in `content/pages/legal.ts` is null).
- Trade page: stats, commission and rates, reply-time promise, hours and partner benefits (`TRADE_CLAIMS`) (Q4, Q35).
- Order page: "Your voucher is ready to download" until SMTP is confirmed (ORDER_EMAIL_SENT).
- Pay on the day wording and availability (Q6).

## 4. Owner questions still open

Where a default below says a bracket token is shown, the owner has since decided to hide it until a value exists (section 2).

The default in force is the plan line that mentions the question (from `docs/IMPLEMENTATION_PLAN.md`). No question has been answered in the repository unless that line says so.

- **Q1** Scope of services: boards show desert safaris only.
  - Default in force: Other categories are still routed; they render without the board layout and do not crash (plan, Q1).
- **Q2** Real catalog vs board catalog: boards show six safaris and prices (Evening AED 129, Morning AED 549 (or 149 on home, the boards disagree), Overnight AED 399, VIP AED 329,
  - Default in force: The pages render what the catalog/API returns. Board prices and products are not copied into code; values the API lacks are bracket placeholders with `data-placeholder`.
- **Q3** Social proof and reviews: are "4.9 from 1,284 Google reviews", "180,000+ guests since 2014", "12 years", the review quotes (Sophie M., Ahmed K., Priya S.) real?
  - Default in force: Review cards on the home page are sample cards with bracket placeholders (`[RATING]`, `[REVIEW COUNT]`, `[GUESTS]`, `[YEARS]`, `[GUEST NAME]`, `[REVIEW QUOTE]`), each marked `data-placeholder`. No per-product reviews are shown.
- **Q4** Trade programme: are "38 hotels and agents", "10 to 15% commission, or net rates", "10% concierge commission", "1 day to approve", "30-day invoicing", "private camps 20 t
  - Default in force: Q4 trade numbers and benefits: the stats (38, 10 to 15%, 1 day), the commission figures ("10% commission", "net rates", "30-day invoicing", "20 to 300 guests"), the processing promise ("reply within 1 working day, Sunday to Friday") and the WhatsApp hours (...
- **Q5** Seat hold: boards show the hold timer ("holding your seats until 18:42, 14 minutes") in the cart, but the current rule starts holds at checkout, not at add-to-cart.
  - Default in force: Q5 hold timer: show the banner with a countdown ONLY when a checkout hold exists (`expiresAt` present). Otherwise show the same banner style with reassurance copy without a countdown or claim ("Free cancellation on your trips. Nothing is charged until you p...
- **Q6** Pay on the day: the board offers "Pay on the day ...
  - Default in force: Q6 pay on the day: show the option ONLY when `/v1/checkout/options` allows it; copy must not state "30 days", "cash or card" or any condition until the owner answers (use "Pay when you are picked up. No payment now." only if the API allows). Hidden otherwise.
- **Q7** Tax invoice: confirm the tax invoice PDF is required, plus its legal content ([TRN], VAT number format, company legal name).
  - Default in force: "Download tax invoice" (Q7): hidden until the API exists; do not show a disabled link.
- **Q8** Contact details: WhatsApp +971 50 418 2276, phone +971 4 321 7745, email hello@safeadventures.ae, office Al Quoz Industrial Area 3 and hours (8 am to 10 pm, Sun to Thu 9
  - Default in force: Q8 contact values: phone, WhatsApp, email, address and hours come from `site-settings` / `lib/placeholders.ts` bracket tokens; reply-time chips ("5 min", "Right away", "2 hours"), "Usually replies in 5 minutes" and the opening-hours lines are claims: render...
  - Owner decision (WhatsApp only): the real WhatsApp number is +971 50 834 3662 (`971508343662`), which is already the default in `next.config.ts`, `site.ts` and `.env.example`; the boards' +971 50 418 2276 is not used. Still open in Q8: the landline, email, office address, opening hours and reply times.
- **Q9** Licensing and legal identifiers: `[DTCM NO.]` (board shows "DTCM licence no.
  - Default in force: Legal pages show the current short texts only (Q31). The licence badge shows `[DTCM NO.]` until a number is given; `[LICENCE NO.]` and `[TRN]` are bracket tokens in `lib/placeholders.ts`.
- **Q10** Social login: Google (and Apple) sign-in needs client IDs; include or hide the buttons at launch?
  - Default in force: No Google or Apple sign-in buttons anywhere (the redesigned boards have none).
- **Q11** Change booking: boards promise "Change the date", "Change pickup", "Add or remove guests (pay or refund the difference)", and account "Change date".
  - Default in force: There is no change-booking flow. "Change date" in the account opens a WhatsApp message with the booking reference and date; "Cancel" uses the existing cancel endpoint inside its window.
- **Q12** Arabic: only Home has an Arabic board.
  - Default in force: Arabic text for every page except Home is the developer's translation, shipped as written.
- **Q13** Notifications: board promises "We tell you when seats run low" (wishlist) and "Your driver messages you on WhatsApp the evening before and 15 minutes before pickup".
  - Default in force: The "we tell you when seats run low" and "your driver messages you" promises are not shown.
- **Q14** Existing brand extras: keep or drop the page preloader, sand transition, film grain, video/gallery sections and the service-chooser intro?
  - Default in force: The Preloader, gallery, intro and video sections, the sand-wipe page transition and the film-grain overlay are removed; restore them from git history if the owner wants them back.
- **Q15** Colour rule: spec rule 9 says orange is only for Book now/Checkout/Pay; the new palette uses terracotta more broadly, and white on #D2612C is below AA for small text.
  - Decided by the owner: keep the darker AA tokens (final). See the colour-rule note below.
- **Q16** Free-cancellation wording: copy states "on most safaris" with 24 h (most trips) and 72 h (balloon, overnight): confirm which products are 72 h and that the per-product po
  - Default in force: Cancellation labels come from each product's own `cancellation` policy (`lib/cancellation-label.ts`); product pages hard-code neither 24 h nor 72 h.
- **Q17** Currency, VAT and totals shown on boards (VAT included AED 145.10 on AED 3,047, i.e.
  - Default in force: Prices are shown VAT-inclusive as the API returns them; nothing on the pages changes the 5% rate.
- **Q18** WhatsApp default message text and the business hours for support ("24/7") claims.
  - Default in force: The pages make no 24/7 or reply-time claim; the Why us stats row shows `[SUPPORT HOURS]` and the trade page shows `[WHATSAPP HOURS]` as flagged placeholders. WhatsApp links use the number in site settings.
- **Q19** Quick-booking form: the old WhatsApp quick-booking form was removed from home (board has none).
  - Default in force: No quick-booking form on the home page. `components/landing/quick-booking.tsx` is no longer imported anywhere.
- **Q20** Home package audience tags (Family/Couples/Thrill-seekers/Luxury/Overnight) and hero tab to product mapping (incl.
  - Default in force: Audience tags and the hero tab mapping are shipped as built in the home module and listed in section 9b.
- **Q21** Category chips: which products appear under "All safaris" on the desert page?
  - Default in force: Chip to data mapping lives in ONE pure function `categoryChip(product)`: Evening = section evening; Morning = morning; Overnight = overnight; Private = private; Balloon = balloon; Adventure = buggy or quad. Sections camel, dinner and trips have no chip: the...
- **Q22** Filters "Hotel pickup" and "Instant confirmation": confirm every safari includes free hotel pickup (we derive it from pickup zones) and that `confirmationType = instant`
  - Default in force: Q22: "Hotel pickup" filter and card line only where the catalog says so (`pickupZones.length > 0`); "Instant confirmation" from `confirmationType`.
- **Q23** Compare table columns "Food" and "Car": the catalog has no food field.
  - Default in force: Q23: no Food column; Car column only if derived from variant kind is reliable, else omit it too.
- **Q24** Product reviews: the mobile board shows three review cards (Sophie M., Priya S., Ahmed K.) and "412 reviews for this safari"; the desktop board shows none.
  - Default in force: Q24: no per-product reviews and no Reviews tab (M4-T8 skipped).
- **Q25** Category stats "180,000+ guests since 2014" and "4.9 ★ / 1,284 Google reviews" (desktop header) are not in the catalog: confirm values or drop (see Q3).
  - Default in force: Q25: header stats rendered as bracket placeholders with `data-placeholder` (same method as M2); never invent figures.
- **Q26** Product pickup line "Your driver messages you the evening before" (booking sheet): real service?
  - Default in force: Q26: omit the "driver messages you" sentence.
- **Q27** Cart upsells: the board shows "Private photographer AED 250", "Front-row seats at camp AED 60" and "Upgrade to a private 4x4 + AED 441".
  - Default in force: Q27 upsells (new): the board's cards (private photographer, front-row seats, "Upgrade to a private 4x4 + AED 441") are not in the catalog; "upgrade" is a variant change, not an add-on, and the cart API may not allow adding add-ons to an existing line. Defau...
- **Q28** Promo wording: board shows the "FIRSTTRIP" code and message "AED 50 off your first booking is applied." Is there a first-booking promo and what are the real codes/message
  - Default in force: Q28 promo copy (new): board message "AED 50 off your first booking is applied." Default: neutral generated line "Code <CODE> applied: <amount> off." Unapplied state: input + "Apply" (>= 44px); invalid code: inline neutral message "Code not valid" (TC-12 tex...
- **Q29** Checkout travellers: the board shows saved travellers and "Add a traveller" for signed-in users.
  - Default in force: Q29 (new) travellers: the API takes `contact` plus `otherTravellers` (first and last names, one per extra guest). Default: keep the existing per-guest name rows, styled as the board rows (initials avatar, type label from the cart pax: Adult / Child with age...
- **Q30** Pickup areas: the Contact board lists "Free pickup from Dubai Marina, JBR, Palm Jumeirah, Downtown, Business Bay, Al Barsha, Deira, Sharjah (+AED 50)".
  - Default in force: "Free pickup from" chips and the "Sharjah (+AED 50)" surcharge (Q30, new): hide the whole card until the owner confirms the pickup areas and any surcharge.
- **Q31** Legal pages: the boards include full Terms, Privacy, Cookies, Cancellation and What-to-wear text with binding commitments (refund timings, partial refunds, Tabby, hold ti
  - Default in force: Q9/Q31 LEGAL BODY TEXT (new, blocking T2): the board bodies contain binding commitments that are business and legal decisions (refund periods "5 to 10 business days", "30 minutes", 50% partial refunds, "Tabby", "15-minute hold", "cash refunds in 7 days", et...
- **Q32** Why us / Safety claims: confirm the six safety rules, the evening timeline, "drivers with 5+ years", "every car on GPS", "cars checked every day", "first aid in every car
  - Default in force: Why us Safety copy (Q32, new; FINAL coordinator ruling): the six rules, the evening timeline and the "not for everyone" list are factual operational/safety claims customers rely on. They render from ONE content constant `WHY_US_SAFETY_CLAIMS` in `src/conten...
- **Q33** Marketing emails: the create-account board offers "Send me offers and new trips, about twice a month".
  - Default in force: Marketing opt-in checkbox (Q33, new): there is no API field. Default: hide it. Do not collect consent that is not stored.
- **Q34** Guest bookings joined to a new account ("Your guest bookings are added to it"): is that the intended behaviour (match by email)?
  - Default in force: "Your guest bookings are added to it" (Q34, new): show only if the API links guest orders by email at register/login (Developer verifies and reports); otherwise use the shorter "Takes 30 seconds."
- **Q35** Trade login before the portal: the Partner log in page and its panel promise portal features (book seats, today's pickups, commission, statements) that do not exist.
  - Default in force: Q4b (trade login, new Q35): there is no partner portal, so a "Partner log in" entry point leads nowhere useful and the panel promises features that do not exist. Default: build the `/trade/login` page (consumer login variant, same API `POST /v1/auth/login`)...

### Colour rule (Q15): decided by the owner

`docs/PROJECT_SPEC.md` rule 9 now reads: "Terracotta is the action and accent colour: primary buttons, links and small kickers." The new design system uses terracotta more widely (buttons, links, kickers) and darkened the tokens so white text on terracotta passes 4.5:1: `--terracotta` `#d2612c` became `#bf5322`, `--terracotta-deep` `#b4531f` became `#a94a1b`, `--success` `#12805c` became `#0c6446` (`apps/web/src/app/globals.css`). The owner has decided to keep these tokens. Rule 9 was rewritten to match the approved redesign.

## 5. Known gaps and costs

- `/favicon.ico` is missing and answers 404 (S4, deliberately left); the SVG and Apple touch icons work.
- Known cost, not optimised: a signed-in customer makes one extra `/v1/me` request before each cart read, cart write and checkout start (`ensureSession` in `apps/web/src/lib/session.ts`).

## 6. Known issues (accepted for Phase 1 at e454d58)

- **S3, owner decides whether to fix before go-live:** a signed-in customer's access cookie has expired and the refresh itself fails (server 500 or network error). Cart, promo and checkout start then continue as a guest with no message: the cart can look empty, and an order could be left unlinked from the account. A refused refresh (session over) correctly continues as guest. Not worse than before the renewal fix. Proposed fix: when the session mark is still set and renewal fails, stop and show the existing error. Cost: one Developer, Tester and coordinator cycle.
- **S4:** one transient 500 from `/v1/me` means a wishlist heart is silently not saved and later disappears.
- **S4:** a guest on `/wishlist` gets two 401 lines in the console (`/v1/me`, then the refresh).
- **S4:** `/favicon.ico` answers 404; the SVG and Apple touch icons work.
- **Known cost:** a signed-in customer makes one extra `/v1/me` request before each cart read, cart write and checkout start.

## 7. Not verified

- Two real browser tabs refreshing at once against the live API (tested with mocks only).
- Browsers other than Chromium.
- The Stripe redirect.
- Real email delivery.
- The Arabic copy (Q12).

## 8. Release blockers: refund defects

**Do not go live without all four fixed.** The Phase 1 branch and `main` have all four. All four are fixed on `claude/admin-panel-phase2` only, so a release cut from it contains the fixes. 3 and 4 passed the Tester's check of `c5034b8..4ef083f` (API jest 108/108; live-API e2e 2157 passed, 0 failed, 372 skipped); the Developer's later full run at `18c271b` passed 2159, 0 failed, 370 skipped. Stripe was mocked throughout.

| #   | Defect                                                                                                                                                                                                                                                                                                                                                                               | How it was found                                  | Fix task (admin branch)                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1   | Admin "Cancel and refund" ignores the API's answer and shows the booking as refunded even when the cancel is refused or fails, so staff can believe money was returned when it was not.                                                                                                                                                                                              | Reported by the Developer from the code           | F18: `49cd4a1`; refunded and cancelled rows: `bb6189f`, `79baab2`                                                   |
| 2   | Admin "Cancel and refund" has no confirm step: one click cancels and refunds the full amount.                                                                                                                                                                                                                                                                                        | Reported by the Developer from the code           | F19: `211d2f2`, with its dialog focus fix `bd984b0`; unpaid wording: `79baab2` (titled "test(web)", holds web code) |
| 3   | Two simultaneous cancels of one booking (customer or admin) can both attempt a refund and both release the seats.                                                                                                                                                                                                                                                                    | From the code; reproduced by tests before the fix | P1: `aa87804`, `d0ab3aa`, `cd733f6`                                                                                 |
| 4   | A card payment that succeeds after the order was closed (cancelled by staff or customer, or the 15-minute hold expired while the Stripe page was still open) re-opens the order as confirmed and issues vouchers, but the seats were already released, so the departure can be oversold and a cancelled booking comes back. `finalize` checks the payment's status, not the order's. | From the code; reproduced by tests before the fix | P1b: `f7c7cfc`, `d0ab3aa`, `9d92ecd`, `686be9d`, `4ef083f`                                                          |

Update this table with the commit of each fix, and keep it until the fixes are in the code that goes live.

**Backporting defects 1 and 2:** the fix commits will not cherry-pick onto the live branch. They depend on F16 (`authFetch`) and on files that Phase 2 moved or added (the cancel client and the kit dialog). Bringing them over means a small rewrite of `AdminView` there.

**Release candidate: code at `bc6ac64`** (later commits change documents only). Tester PASS: build, typecheck, lint and tests; full e2e with the live API 2866 passed, 0 failed, 370 skipped. A signed-in normal build was last checked by hand at `dd207fd`; the changes since touch sample-data screens only. No new admin module has run against a real API. Minor (S4) admin findings from the design audit remain.

**Before go-live, for 3 and 4**

- Not tried against real Stripe (no test keys): do one test-mode payment, cancel and refund. The Redis queue was not tested either.
- Owner to confirm: a payment made after the 15-minute hold expired is confirmed if seats are free and refunded if not (built as the default; no answer yet). A payment for a cancelled or replaced checkout is always refunded.
- Owner to approve the new English "payment refunded" email.
- Watch for a late-payment refund that keeps failing until Stripe stops redelivering (about 3 days): the money stays taken and nothing retries. Check payments that have `refundStartedAt` set and a status other than `refunded`.
- Watch refunds left `pending` in the refund ledger. Two rare cases are not closed: (a) a server process frozen for minutes between its last check and the refund leaving; (b) a refund Stripe processes more than 2 minutes after our call timed out, once it has been written off. After go-live, compare Stripe's refunds with the ledger.

**Known after the fixes (S4, not blocking)**

- Several deliveries of one late payment arriving together: one succeeds, the others answer 500 and Stripe retries. Money and email go out once.
- Two checkouts of one cart started at the same moment do not replace each other, so both could be paid (found by reading; unchanged from before).

**Also for the release PR description**

- The new admin screens of Phase 2 run on sample data only. A production build refuses sample data, so this release shows the existing bookings, products, content and settings screens. Dashboard, calendar, customers, partners, payments, promos and team have no screen until their API exists.
- Open owner items: missing values (section 2), claims to verify (section 3), owner questions (section 4 here, and `docs/PHASE2_PLAN.md` section 5 for the admin panel).
- Accepted known issues and what was not verified: sections 6 and 7.
