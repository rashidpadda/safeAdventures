# Safe Adventures: website redesign implementation plan

Author: Tech Lead. Status: ready for hand-over to Developer and Tester agents.
Branch: one working branch, never merged by the agents. Commit per task (conventional commits, repo has commitlint).

Board folder (read-only reference): `/tmp/claude-0/s/077860152984/scratchpad/canvas/project/*.dc.html`. `canvas.json` was NOT present in the local copy; the board list below comes from the file names. Ignore `Style`, `ConceptA/B/C`. Board images use `/_blob/<id>`; keep using the repo photos in `apps/web/public/images` (via `photoSrc` in `apps/web/src/lib/media.ts`).

---

## 0. How we work

### Roles and loop

1. Developer implements ONE task at a time, runs the task's checks, commits, reports "task done: files, commands run".
2. Tester validates when a MODULE is complete (and may validate a task early if the Developer asks). Tester runs the module acceptance list (section 2 checks plus the module's own criteria) and replies PASS or a numbered defect list.
3. Developer fixes defects, Tester re-validates only the failed items plus a regression smoke (`e2e/smoke.spec.ts`).
4. A module is "done" only on Tester PASS. Tech Lead is consulted for any decision not covered here; business decisions go to the owner (section 9), never decided by agents.

### Hard rules for every task

- Max 3 files touched per task (new files count; `messages/en.json` + `messages/ar.json` count as 2 files, so a task that adds copy usually has at most 1 other file. If more is needed, split the task: a "copy" task is allowed to touch just the 2 message files).
- Do not rewrite what works: keep data fetching, API calls, form logic, cart/checkout state, `next-intl` routing, `photoSrc`, currency, `site-settings`. Change markup, classes and layout.
- No hard-coded hex in components: use Tailwind tokens (section 1). Boards' inline hex map to tokens.
- All user-facing strings via next-intl keys in BOTH `en.json` and `ar.json` (parity is enforced by a test, see M0).
- No float money; keep `Price` component / `@safeadventures/shared` money helpers.
- RTL: use logical Tailwind utilities (`ps-`, `pe-`, `ms-`, `me-`, `start-`, `end-`, `text-start`, `rtl:` variants). No `left-`/`right-`/`ml-`/`mr-` in new code except for deliberate, commented cases.
- Placeholders for unknown business data are written as the bracket tokens `[LICENCE NO.]`, `[DTCM NO.]`, `[TRN]`, `[OFFICE ADDRESS]`, rendered by one helper (M1-T9 `lib/placeholders.ts`) so they can be replaced in one place. Do not invent numbers.

### Global acceptance checks (referenced as G1..G10 in every module)

Run by the Tester with Playwright (M0) at viewport widths 320, 360, 390, 1024, 1440 for each route of the module, in `en` and `ar` unless a module says otherwise.

- G1 No horizontal overflow: `document.documentElement.scrollWidth <= window.innerWidth` at all five widths, and no element whose bounding box exceeds the viewport (helper `assertNoOverflow(page)`), including with menu/drawer open, in RTL, and with long Arabic strings.
- G2 Tap targets: every `a`, `button`, `input`, `select`, `textarea`, `[role=button]` that is visible and interactive at width <= 1024 measures >= 44x44 CSS px (helper `assertTapTargets(page)`). Inline text links inside paragraphs are exempt; footer links and nav links are not.
- G3 `pnpm --filter @safeadventures/web typecheck`, `lint`, `test` pass; root `pnpm build` passes at module end.
- G4 i18n: every key used by new code exists in `en.json` and `ar.json` (parity test green; no key renders as `namespace.key` text in either locale).
- G5 Visual: at 390 and 1440, screenshot matches the board section by section (layout, order, colours, copy). Tester compares against the board opened at 390 / 1440 and records pass/fail per section. Playwright `toHaveScreenshot` baselines are created AFTER the Tester accepts a page (so baselines are not the bar; the board is).
- G6 RTL (`/ar`): `dir=rtl`, icons that imply direction (arrows, chevrons) are mirrored, text aligned start, numbers/prices/phone numbers remain legible (use `dir=ltr` spans for phone numbers and references), font is IBM Plex Sans Arabic, no clipped text.
- G7 Accessibility basics: one `h1` per page, heading order, labelled form controls, visible focus ring, `alt` on photos, contrast >= 4.5:1 for body text (terracotta #D2612C on white is only 3.7:1: use `accent` #B4531F for small text on light backgrounds; terracotta only for large text, fills with white/ink bold text >= 18px, or icons), `prefers-reduced-motion` respected.
- G8 No console errors or failed requests other than the known `/v1/*` when API is not running (pages must fall back to sample data, as they do today).
- G9 Performance sanity: no layout shift from font swap > 0.1 CLS on home at 390 (use `next/font` with `display: swap` and size-adjust, already default), images use `next/image` or have width/height, hero image `priority`.
- G10 Behaviour of existing flows unchanged: M0 smoke flow (home to product to add to cart to checkout, dev adapter) still passes (needs API with `MONGO_MEMORY=true`).

---

## 1. Design system mapping (used by M1)

| Board value                                          | Token                                  | Notes                                           |
| ---------------------------------------------------- | -------------------------------------- | ----------------------------------------------- |
| Ink #102A2C                                          | `ink` DEFAULT (text, dark sections)    | board body text uses #12262A in places; use ink |
| Ivory #FFFAF3                                        | `ivory` (page tint, cards)             | white #FFFFFF stays `surface`                   |
| Terracotta #D2612C                                   | `terracotta` DEFAULT / `cta`           | primary buttons, price emphasis (large only)    |
| Accent #B4531F                                       | `terracotta-deep`                      | hover, small text, links on light bg (AA)       |
| Peach #FBEDE3                                        | `peach`                                | chips, soft panels                              |
| WhatsApp #25D366, text #0B3D22                       | `whatsapp` DEFAULT / `whatsapp-ink`    |                                                 |
| Plus Jakarta Sans 400-800                            | `font-sans` (and `font-display` alias) | via `next/font/google`, variable `--font-sans`  |
| IBM Plex Sans Arabic 400-700                         | `--font-arabic`                        | board uses it for Arabic                        |
| Pill buttons, radius 999, h 54-56 desktop, 54 mobile | `Button` variants                      |                                                 |

Compatibility decision (technical): the old tokens (`gold`, `sand-*`, `royal-gold`, `jet`, `charcoal`, `desert-gold`, `dusk`, `night`, `ember`, `champagne`, `dune`, `sunset`, `brand-*`, `font-display` Anton, `font-poster` Bebas) are used by admin and not-yet-migrated pages. In M1 they are KEPT as names but re-pointed to the new palette in `globals.css` (e.g. `--gold` -> terracotta-deep, `--sand-100` -> ivory, `--jet` -> ink, `--charcoal` -> ink), so pages not yet migrated still look coherent. Final cleanup (M13) deletes unused legacy names after a repo-wide grep.
Admin (`/admin`) is Phase 2 and must not regress: it keeps working through the aliases; its own restyle comes in Phase 2.

The current site ships Anton/Bebas/Poppins fonts, a Preloader, a sand-wipe page transition (`template.tsx`), a film-grain overlay and a service-chooser intro. Technical decision: remove Preloader, sand-wipe, film-grain and the intro chooser in M1/M2 (boards have none of them; they hurt mobile performance and CLS). If the owner wants any kept, see question Q14.

---

## 2. What exists vs what is new (summary)

Exists and is reused as-is: next-intl routing (`i18n/routing.ts`, middleware), `catalog.ts` (`apiGet`, `sampleCards`, `sampleDetail`, `sampleCategories`), `currency.ts`, `site-settings.tsx` (whatsappHref, settings, announcement from CMS), `media.ts` photos, `Price`, `BookingWidget` (quote, availability, add to cart), `CartView`/`CheckoutForm` (cart API, promo, 15-min hold, Stripe/dev adapter, pay on arrival), `AuthForm`, `AccountView`, `FindBookingForm`, `OrderView`, `WishlistView`, `MessageForm`/`TradeForm` (`POST /v1/partners/apply`, `POST /v1/contact`), blog pages, `/v1/me/travellers`, `/v1/me/wishlist`, `/v1/orders/lookup`, `/v1/orders/:id/cancel`, `/v1/vouchers/:code/pdf`, `desert.ts` content (PACKAGES, ADVENTURES: 28 experiences exist already, check count), landing components (`hero`, `packages`, `adventures`, `timeline`, `trust`, `gallery`, `cta`) that map conceptually to the new home sections.

New (does not exist): design tokens/fonts, responsive header with drawer, new footer, new top bar, board-style buttons, package filter chips + comparison table, product "included/good to know" tabs, mobile sticky book bar restyle, cart upsells ("Make it even better"), checkout step indicator and section cards, confirmation page redesign (QR, next steps, tax invoice link, add to calendar, share), account "upcoming/past" layout with change date, find-booking info panel, why-us/legal/privacy/terms long-form layouts with TOC and "In short" box, trade landing + trade login, saved travellers UI polish. API gaps (change-date/amend booking, tax invoice PDF, review submission, trade portal login role routing) are listed per module and flagged as optional or as owner questions.

Existing tests that WILL break or become stale:

- `docs/TEST_CASES.md` text (TC-01 "Choose your service panel", "Golden Hour", car fleet, "Cookie notice", headers). Manual doc; M13 updates it. API e2e (`apps/api/src/e2e/*.spec.ts`) are API-only and must NOT break (we do not change API in Phase 1 unless a task says so; API tasks must keep `pnpm --filter api test` green).
- `apps/web/src/lib/lib.test.ts`, `text-overrides.test.ts`: unaffected unless `text-overrides` keys are renamed. Do not rename existing message keys that admin text-overrides reference (`admin-text.tsx` flattens messages): ADD new keys, deprecate old ones only in M13.

---

## 3. Module overview and order

| #       | Module                                                                 | Tasks     |
| ------- | ---------------------------------------------------------------------- | --------- |
| M0      | Test infrastructure (Playwright, helpers, i18n parity)                 | 4         |
| M1      | Foundation (tokens, fonts, buttons, top bar, header, footer, WhatsApp) | 11        |
| M2      | Home (desktop, mobile, Arabic, mobile states)                          | 10        |
| M3      | Category / safaris listing                                             | 6         |
| M4      | Product page                                                           | 8         |
| M5      | Cart                                                                   | 5         |
| M6      | Checkout                                                               | 6         |
| M7      | Confirmation / order page                                              | 5         |
| M8      | Contact + Find booking                                                 | 4         |
| M9      | Why us + Legal, Privacy, Terms (static content)                        | 5         |
| M10     | Auth: login, register, forgot, reset                                   | 4         |
| M11     | Account + Wishlist                                                     | 5         |
| M12     | Trade + Trade login                                                    | 4         |
| M13     | Hardening: RTL sweep, a11y, perf, cleanup, docs                        | 5         |
| Phase 2 | Admin (module level only)                                              | section 8 |

Order matters: M0, M1 first; then M2 (home sets the section patterns), then M3, M4, M5, M6, M7 (booking funnel), then M8 to M12 in any order, M13 last.

Board to module map (all desktop/mobile pairs):

- M1: shell parts of every board (`Main`, `MobileStates` menu-open state)
- M2: `Main`, `HomeMobile`, `HomeAr`, `MobileStates`
- M3: `Category`, `CategoryMobile`
- M4: `Product`, `ProductMobile`
- M5: `Cart`, `CartMobile`
- M6: `Checkout`, `CheckoutMobile`
- M7: `Confirmation`, `ConfirmationMobile`
- M8: `Contact`, `ContactMobile`, `FindBooking`, `FindBookingMobile`
- M9: `WhyUs`, `WhyUsMobile`, `Legal`, `LegalMobile`, `Privacy`, `PrivacyMobile`, `Terms`, `TermsMobile`
- M10: `Login`, `AuthForms`, `AuthMobile`
- M11: `Account`, `AccountMobile`, `Wishlist`, `WishlistMobile`
- M12: `Trade`, `TradeMobile`, `TradeLogin`, `TradeLoginMobile`
- Phase 2: all `Admin*` boards.

Arabic: only `HomeAr` exists as an Arabic board. All other pages get RTL by mirroring the English board using logical utilities and Arabic copy; Tester checks G6 structurally, not against a board. Arabic copy is drafted by the Developer from the English; the owner must approve Arabic wording (Q12).

---

## 4. Phase 1 modules in detail

Conventions: paths are relative to `apps/web/` unless prefixed. "msg" = `messages/en.json` + `messages/ar.json` (2 files). A task listing "msg" has at most 1 other file. T-numbers are in execution order.

### M0 Test infrastructure

Goal: the Tester can run overflow/tap-target/RTL/visual checks and the funnel smoke from the first module.
Boards: none. Routes: none.

- M0-T1: add Playwright. Files: `apps/web/package.json` (devDependency `@playwright/test`, scripts `e2e`, `e2e:install`), `apps/web/playwright.config.ts` (projects: `mobile-320`, `mobile-360`, `mobile-390`, `tablet-1024`, `desktop-1440`; `webServer` = `next build && next start` on 3100 by default, reuse existing server when `E2E_BASE_URL` set; chromium only), `.gitignore` (playwright-report, test-results).
- M0-T2: helpers. Files: `apps/web/e2e/helpers.ts` (`assertNoOverflow`, `assertTapTargets`, `assertHeadingOrder`, `gotoLocale(page,'/path', locale)`, `collectConsoleErrors`), `apps/web/e2e/smoke.spec.ts` (home, product, cart, checkout, find-booking, contact, login load in en and ar with G1 and G8 at all widths; functional funnel test marked `@api` that requires API: add item, open cart, checkout with dev adapter; skipped when `E2E_API` unset).
- M0-T3: i18n parity test. File: `apps/web/src/lib/messages.test.ts` (node --test, imports en/ar json, flattens with `flattenMessages` from `lib/text-overrides.ts`, asserts identical key sets, no empty strings, and Arabic strings contain at least one Arabic letter unless the English value is a brand/number/URL). Currently parity holds (627 keys each), so the test passes on day one and guards every later task.
- M0-T4: CI. Files: `.github/workflows/ci.yml` (add job `e2e` that installs chromium and runs `pnpm --filter @safeadventures/web e2e` without the `@api` tests; allowed to fail until M1 completes, then required), `docs/TEST_CASES.md` untouched.

Acceptance (Tester): `pnpm --filter web e2e:install && pnpm --filter web e2e` runs on the current site and reports at least overflow failures on the old header (proves the helper detects problems); `pnpm test` runs the new parity test and it passes; breaking parity (remove a key in ar.json locally) makes it fail (Tester reverts).
Risk: Playwright browser download may be blocked by the agent proxy; fallback is `E2E_BASE_URL` + a pre-installed chromium path via `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. Tech Lead to be informed immediately if install fails.

### M1 Foundation

Boards: `Main` (header, top bar, footer, buttons), `MobileStates` (menu-open state), `HomeMobile` (mobile header), `HomeAr` (RTL header and footer).
Routes: all (shared layout in `src/app/[locale]/layout.tsx`).

Header spec (technical decisions):

- Top bar (board: "Free hotel pickup and free cancellation up to 24 hours on most safaris"): full-width ink strip, text-xs/sm, centered, wraps to 2 lines max on 320; mobile variant shorter text ("Free hotel pickup, free cancellation on most safaris" as in `MobileStates`). Uses the existing CMS `settings.announcement` when enabled, else the default copy. Not sticky.
- Header: sticky top, ivory/white, logo wordmark `Safe Adventures` + subline "Dubai desert safari" (existing `BrandLogo` restyled).
- Breakpoints: nav inline from `xl` (>=1280px) only. Board nav = Desert safaris, Experiences, Why us, Journal, Contact + language + WhatsApp + Sign in + Book now; this overflows below ~1156px in the board template. Real CSS: below 1280 only logo, a compact action cluster (wishlist/cart icon buttons, WhatsApp icon button 44px, hamburger 44px) remain; everything else moves into a full-height drawer (Radix Dialog already in deps) containing nav links, language switch, currency, search field, WhatsApp full-width button, Sign in, Book now. Between 1280 and 1440 the text labels use `text-sm` and `gap-5` so 1280 does not overflow (Tester checks 1280 and 1156 in addition to the five widths in this module).
- Search + currency: kept (they exist and are tested manually in TC-03/TC-06). Search lives in the drawer on <xl and as an icon-triggered popover on xl. Currency lives in the drawer and footer.
- Language switch: text link "العربية" / "English" (board), preserves path (existing `usePathname`/`router.replace`).
- Cart/wishlist counts badge: reuse existing `sa_wishlist` localStorage and cart count logic from current `site-header.tsx`.
- Body scroll lock when drawer open; Escape closes; focus trap (Radix); focus returns to the hamburger.

Footer spec: board footer (Safe Adventures description "Adventure, done safely. Desert safaris with hotel pickup, licensed by Dubai Tourism (DTCM).", Safaris list, Company list: Why us, Journal, Find my booking, Trade, Contact, legal links, payment/licence line with `[DTCM NO.]`, `[TRN]`, `[OFFICE ADDRESS]` placeholders, social links from `site-settings`, newsletter form reuse `newsletter-form.tsx` if present on the board footer, language/currency). Columns collapse to 2 columns at 390 and 1 at 320.

Tasks:

- M1-T1: tokens. Files: `tailwind.config.ts`, `src/app/globals.css`. Add colours per section 1 (`ivory`, `terracotta{DEFAULT,deep}`, `peach`, `whatsapp{DEFAULT,ink}`, ink = #102A2C), fontFamily `sans`/`display` -> `--font-sans`, Arabic stack; re-point legacy vars (compat decision); add `--header-h` var and `scroll-margin-top` for anchors; shadows `card` softened; set `html{scroll-behavior:smooth}` guarded by reduced-motion; remove `.film-grain`, `sand-wipe` keyframes only if no other component uses them (grep first).
- M1-T2: fonts + layout shell. Files: `src/app/[locale]/layout.tsx`, `src/app/[locale]/template.tsx`. Swap to `Plus_Jakarta_Sans` (weights 400-800) and `IBM_Plex_Sans_Arabic` (400-700); body font class; remove Preloader, film-grain, sand-wipe template (template becomes pass-through fragment); keep `NextIntlClientProvider`, settings provider, cookie banner, WhatsApp. `dir` handling unchanged. `lang=ar` uses Arabic font first.
- M1-T3: Button. Files: `src/components/ui/button.tsx`, `src/components/ui/button.test.ts`? (no: node test cannot render; instead keep a class-name unit test of `buttonVariants`), so files: `button.tsx`, `src/components/ui/button.test.ts`. Variants: `primary` (terracotta fill, white text, pill), `outline` (ink border), `ghost`, `whatsapp` (#25D366 / text #0B3D22), `dark` (ink fill), `soft` (peach). Sizes: `sm` h-11 (>=44 tap), `md` h-12, `lg` h-14 (54-56 as boards); optional trailing arrow-circle (board `.btn` pattern) as `icon` prop using `ArrowRight` flipped in RTL (`rtl:-scale-x-100`). Keep existing variant names `cta`, `light` as aliases so old call sites compile (map to new look); remove aliases in M13.
- M1-T4: top bar. Files: `src/components/top-bar.tsx` (new), `src/app/[locale]/layout.tsx` (replace inline `Announcement`), `msg`? That is 4 files. Split: T4a top-bar.tsx + layout.tsx; copy goes in M1-T10 (msg task). Keys used: `topbar.free`, `topbar.freeShort`.
- M1-T5: BrandLogo restyle. Files: `src/components/brand-logo.tsx` (wordmark + subline, tone prop `light|dark`, sizes), `src/components/footer-brand.tsx`? Not needed: single file.
- M1-T6: header shell + drawer. Files: `src/components/site-header.tsx` (rewrite markup: top-level `<header>`, desktop nav, action cluster, hamburger), `src/components/site-header-drawer.tsx` (new, Radix Dialog, links, language/currency/search, WhatsApp, sign-in, Book now). Search logic and counts logic are moved, not rewritten.
- M1-T7: header sub-parts. Files: `src/components/site-header-search.tsx` (new; extracted debounced search from current header, 44px input, results list as popover on xl and inline list in drawer), `src/components/currency-switcher.tsx` if it is currently inline (check; else reuse), `src/components/language-switch.tsx` (new tiny component). Header and drawer import these.
- M1-T8: footer. Files: `src/components/site-footer.tsx` (restyle to board; keep `ADVENTURES`/`PACKAGES` links, legal links to `/legal/*` slugs: M9 adds new slugs), `src/components/footer-columns.tsx` (new, presentational).
- M1-T9: placeholders helper + WhatsApp. Files: `src/lib/placeholders.ts` (+ test: returns bracket token when the value is empty; values come from `site-settings` when the owner supplies them), `src/components/landing/effects.tsx` (restyle `FloatingWhatsApp`: 56px circle #25D366, bottom-end with safe-area inset, hidden on product page mobile where the sticky book bar exists, avoid overlap with cookie banner), `src/lib/placeholders.test.ts`. (3 files.)
- M1-T10: copy. Files: `messages/en.json`, `messages/ar.json` (nav: desertSafaris, experiences, whyUs, journal, contact, signIn, bookNow, menu, close, openMenu; topbar; footer; drawer). Arabic from `HomeAr` board where present.
- M1-T11: cookie banner + skip link. Files: `src/components/cookie-banner.tsx` (restyle, 44px buttons, does not cover the WhatsApp button and sticky bars: stacks above, dismiss writes the existing cookie), `src/app/globals.css` (skip-link focus style).

Acceptance (Tester):

- At 320/360/390/1024/1156/1280/1440, `/en` and `/ar` header: no horizontal overflow; below 1280 nav links hidden and hamburger visible; at >=1280 all board nav items visible on one row with no wrapping and no clipping, including with 99 cart items and long Arabic labels.
- Hamburger >= 44x44; opens drawer; drawer lists Desert safaris, Experiences, Why us, Journal, Contact, language switch, currency, search, WhatsApp button, Sign in, Book now; scroll locked; Escape closes and returns focus; links navigate and close the drawer; works in RTL (drawer slides from the start edge).
- Fonts: computed `font-family` for body starts with Plus Jakarta Sans (en) and IBM Plex Sans Arabic (ar); no Anton/Bebas/Poppins loaded (check network).
- Colours: `getComputedStyle` of Book now = rgb(210,97,44) bg; WhatsApp button rgb(37,211,102) with text rgb(11,61,34); body text ink rgb(16,42,44); page bg white/ivory per board.
- Footer matches board at 390 and 1440; placeholders `[DTCM NO.]`, `[TRN]`, `[OFFICE ADDRESS]` visible in brackets until owner data arrives; footer link tap targets >= 44.
- Preloader, sand-wipe and film grain no longer present in DOM.
- Cookie banner dismisses and stays dismissed after reload (existing behaviour); does not overlap floating WhatsApp.
- Not-yet-migrated pages (e.g. `/en/cart`, `/admin`) render without broken colours or missing text (compat aliases).
- G3, G4, G8, G10.
  Tests to add: `button.test.ts`, `placeholders.test.ts`, Playwright `e2e/shell.spec.ts` (drawer open/close, overflow at 1156/1280, fonts, colours, RTL drawer side).
  Risk: header search/currency placement is a UX change from today; the removal of Preloader changes first-load feel (Q14).

### M2 Home

Boards: `Main.dc.html` (1440), `HomeMobile.dc.html` (390), `HomeAr.dc.html` (RTL, 1440), `MobileStates.dc.html` (menu open and other mobile states, check each state it shows).
Route: `src/app/[locale]/page.tsx`.
Sections from the boards (in order): hero "Pick your desert day." with six tile cards (Evening safari, Morning dunes, Overnight camp, Quad bikes, Dune bashing, Private tour; each with duration, pickup/safety line, from-price, WhatsApp, Book now, pager "01 / 06" on desktop, horizontal swipe on mobile) and DTCM badge; trust strip (free cancellation 24 to 72 h, secure payment, VAT included, 4.9 rating, licensed, free pickup); "Safari packages" with "Who is coming?" chips (All, Family, Couples, Thrill-seekers, Luxury, Overnight), sort, six package cards; "Twenty-eight things to do" experience chips/cards; "Your evening, hour by hour" itinerary; reviews carousel (Google/Tripadvisor tags); "Adventure with confidence" (safety/trust); "Good to know" accordion (FAQ, Radix Accordion exists); final CTA "The dunes are calling. Will you answer?".

Existing to reuse: `landing/hero.tsx`, `packages.tsx`, `adventures.tsx`, `timeline.tsx`, `trust.tsx`, `cta.tsx`, `showcase.tsx`, content in `src/content/desert.ts` (ADVENTURES, PACKAGES), `SafariCard`/`ProductCard`, `photoSrc`. These are rewritten in place (markup/classes), data layer untouched. `landing/gallery.tsx` (social gallery) and `video.tsx`, `intro.tsx`, `effects.tsx` Preloader are not on the new boards: stop rendering them on home (keep files until M13 cleanup).

Data decision: the board prices/products (Evening AED 129, Morning 549, Overnight 399, VIP 329, Balloon combo 1295, Extreme 599) differ from the repo seed catalog (`classic-evening-safari` etc.). The Developer renders what the catalog/API returns; board numbers are NOT copied into code. Where a section needs data the API lacks (ratings count, review quotes, "28 experiences" count, "guests since 2014", "4.9 from 1,284 Google reviews"), see Q2 and Q3. Until answered, use the existing CMS/site-settings or sample data and mark with a `data-placeholder` attribute so the Tester can list them.

Tasks:

- M2-T1: home page composition. Files: `src/app/[locale]/page.tsx`, `src/components/landing/types.ts` (if prop types change). Order sections per board; remove intro/preloader/gallery/video usage; keep `generateMetadata` and JSON-LD if present.
- M2-T2: hero (board: centred H1, tab row, full-width dark card; NOT two-column; mobile keeps the tab row, horizontally scrollable, tabs >= 44px). Files: `src/components/landing/hero.tsx`, `src/components/landing/hero-tiles.tsx` (new: six tiles, scroll-snap carousel on mobile with 44px dots/arrows not required; pager on desktop). Hero image via `photoSrc`, `priority`, `sizes`. H1 clamps `text-4xl sm:text-5xl xl:text-7xl`. No fixed heights causing overflow at 320.
- M2-T3: trust strip. Files: `src/components/landing/trust.tsx` (+ optional `trust-item.tsx` not needed). Grid 2 cols mobile, 4-6 cols desktop.
- M2-T4: packages section + filter chips. Files: `src/components/landing/packages.tsx`, `src/components/landing/package-filters.tsx` (new client: chips All/Family/Couples/Thrill-seekers/Luxury/Overnight filter the cards client side; sort select; chips horizontally scrollable with 44px height, snap, no page overflow), `src/lib/package-filters.ts` (pure function `filterPackages(list, audience)` + `src/lib/package-filters.test.ts` -> that is 4 files; split: T4 = packages.tsx + package-filters.tsx; T4b = pure fn + test; T4 depends on T4b, so order T4b first). Cards use the shared `PackageCard` (created in M3-T1; M2 builds an interim `landing/package-card.tsx`, which M3 promotes to `components/package-card.tsx`: decision: create `src/components/package-card.tsx` now in M2-T4b and reuse in M3, M11).
- M2-T5: experiences ("Twenty-eight things to do"). Files: `src/components/landing/adventures.tsx`, `src/components/landing/adventure-chip.tsx` (new). Tap on a chip shows which packages include it (board: "Tap one to see which"); chips >= 44px, wrap, no overflow.
- M2-T6: itinerary. File: `src/components/landing/timeline.tsx` (vertical on mobile, 6 steps with times, link "See the full 10-step itinerary" to the evening product page anchor).
- M2-T7: reviews. Files: `src/components/landing/reviews.tsx` (new; scroll-snap row, quote, initials avatar, source badge), `src/components/landing/showcase.tsx` (remove or reuse for the safety section "Adventure with confidence"). Review data: from site settings/CMS if available else sample constant in `src/content/desert.ts` flagged placeholder (Q3).
- M2-T8: FAQ and final CTA. Files: `src/components/landing/faq.tsx` (new, Radix Accordion, ">=44px triggers, first item open on desktop, all closed mobile"), `src/components/landing/cta.tsx`.
- M2-T9: copy. Files: `messages/en.json`, `messages/ar.json` (namespace `landing.*`/`home.*`; Arabic text taken verbatim from `HomeAr.dc.html`). Split into T9a (hero, trust, packages) and T9b (experiences, itinerary, reviews, FAQ, CTA) if the diff is large; each is 2 files.
- M2-T10: SEO + sample data cleanup. Files: `src/app/[locale]/page.tsx` (metadata), `src/content/desert.ts` (sample fallbacks used when API is down).

Acceptance (Tester):

- At 390: hero H1 "Pick your desert day." fully visible above the fold with first tile peeking; tiles swipe horizontally inside their own container (page does not scroll sideways); each tile's WhatsApp and Book now buttons >= 44px; Book now goes to the product page, WhatsApp opens `wa.me` link from site settings.
- At 1440: layout matches `Main` (centred H1 "Pick your desert day." with subline, a row of 6 icon category tabs (Evening safari, Morning dunes, Overnight camp, Quad bikes, Dune bashing, Private tour), then ONE full-width dark hero card for the selected tab with pager "01 / 06", duration, pickup, from-price, WhatsApp and Book now; 3-column packages grid, etc.) section by section; at 1024 (tablet) 2 columns, no overflow.
- Package chips filter the list; "All" resets; count text updates ("6 packages"); filter unit test passes.
- FAQ accordion keyboard operable.
- `/ar` home matches `HomeAr` structure: `dir=rtl`, headline "اختر يومك في الصحراء.", carousel direction reversed, arrows mirrored, prices "AED" legible.
- Each photo loads (no 404 for `/images/*`); no `/_blob/` URLs anywhere (grep DOM).
- Home no longer renders Preloader/intro/gallery/video; Lighthouse-ish: LCP image has `priority`.
- Mobile states board: menu open (M1), plus any other state present in `MobileStates` (Tester lists each state and marks pass/fail; Developer implements those that are UI states, e.g. sticky mobile CTA).
- G1 to G10.
  Tests: `package-filters.test.ts` (node), Playwright `e2e/home.spec.ts` (overflow x5 widths x2 locales, chips filter, tile swipe, tap targets, RTL smoke).
  Risks: Arabic carousel scroll direction (`scrollLeft` is negative in RTL in some browsers: use `scrollBy({left: dir * w})` with `getComputedStyle(el).direction`, or avoid JS and use CSS scroll-snap with buttons only); heavy home images on mobile (use `sizes`, `loading=lazy` below the fold).

### M3 Category / safaris listing

Boards: `Category.dc.html`, `CategoryMobile.dc.html`.
Routes: `src/app/[locale]/[category]/page.tsx` (existing, 234 lines, with API filters: city, price, style; the board is designed for `/desert-safaris`).
Board content: breadcrumb, H1 "Desert safaris in Dubai", rating/guests/lowest-price stats, category chips with counts (All safaris, Evening, Morning, Overnight, Private, Balloon, Adventure), sidebar filters desktop (price range slider AED 100 to 900, duration, style Shared/Private/VIP, good-to-have toggles, rating), bottom-sheet filters on mobile, sort, results count with date/guests summary, package cards, "Compare the six safaris" table, "Not sure which one?" WhatsApp panel, "Which safari is right for us?" guide.

Existing: server-side filtering (`catalog.filters.ts` with city/price/style, tested in API), `ProductCard`/`SafariCard`. Reuse API params; additional filters (duration bucket, free cancellation, instant confirmation, hotel pickup, rating) are applied client-side on the returned list unless the API already supports them (Developer checks `catalog.filters.ts` first; do NOT change API in Phase 1 without Tech Lead approval).

Tasks:

- M3-T1: promote `package-card.tsx` (from M2) to final board card (image, badges "Most popular", hours/pickup line, rating, includes list with "+N more included", from-price with VAT included, "Check availability" button). Files: `src/components/package-card.tsx`, `src/components/package-card-skeleton.tsx` (loading state).
- M3-T2: listing filter logic. Files: `src/lib/listing-filters.ts` (pure: duration bucket, style, toggles, rating, price range, sort), `src/lib/listing-filters.test.ts`.
- M3-T3: filter UI. Files: `src/components/listing-filters.tsx` (sidebar on lg, `Dialog` bottom sheet on <lg with sticky "Show N safaris" button 48px; chips row for categories), `src/components/range-slider.tsx` (accessible dual slider, touch-friendly 44px thumbs).
- M3-T4: page. Files: `src/app/[locale]/[category]/page.tsx`, `src/components/listing-header.tsx` (breadcrumb, H1, stats).
- M3-T5: comparison table + advice. Files: `src/components/compare-table.tsx` (table desktop; stacked cards mobile, no horizontal page overflow; if horizontal scroll is used it is inside its own container with fade hint), `src/components/safari-guide.tsx` ("Which safari is right for us?" and WhatsApp panel).
- M3-T6: copy. msg only.

Acceptance: sidebar visible at 1440, hidden at 390 with a "Filters" button >= 44px opening a sheet; applying filters updates count and list; "Clear all" resets; empty state "no safaris match" with clear button; sort works; price slider min/max keyboard operable; compare table readable at 390 without page overflow; category page for other categories (existing `/[category]` slugs like airport transfers if still routed) does not crash; `/ar` mirrored; G1..G10.
Tests: `listing-filters.test.ts`; Playwright `e2e/category.spec.ts` (filter, sheet, clear, empty state, overflow).
Risk: board shows 6 safaris, repo seed has more products per category; chip counts must be computed from data, never hard-coded.

### M4 Product page

Boards: `Product.dc.html`, `ProductMobile.dc.html`.
Route: `src/app/[locale]/[category]/[slug]/page.tsx`, `src/components/product-view.tsx` (232 lines), `src/components/booking-widget.tsx` (274 lines).
Board content: breadcrumb, badges (Free cancellation, Instant confirmation), H1, rating/reviews, Save and Show all photos, gallery (grid desktop, swipe mobile with counter), facts row (Pickup, Duration, Guides speak, Cancellation), sticky tab nav (Overview, Itinerary, What is included, Good to know), overview and highlights, itinerary list, included/not included, "Good to know" (important information, what to bring, meeting point map), more safaris, sticky booking card (desktop) and sticky mobile bar + booking sheet.

Existing: all data and sections (JSON-LD, itinerary, inclusions, FAQ, map, cancellation, related) are rendered; `BookingWidget` does quote/availability/add to cart with variants, date, slot, pax, add-ons; mobile sticky bar exists (`md:hidden`). Changes are visual plus a mobile booking sheet.

Tasks:

- M4-T1: gallery. Files: `src/components/product-gallery.tsx` (new: desktop 1+4 grid, mobile snap carousel with "1/8" counter, "Show all photos" lightbox using Radix Dialog), `src/components/experience-photo.tsx` (adjust only if needed).
- M4-T2: header block + facts + tabs. Files: `src/components/product-header.tsx` (new: badges, H1, rating, Save via existing `save-wish.tsx`, facts row), `src/components/product-tabs.tsx` (sticky anchor nav with scrollspy; horizontally scrollable on mobile, 44px).
- M4-T3: content sections. Files: `src/components/product-view.tsx` (compose; restyle overview, itinerary, included, good to know, FAQ using Accordion, map, cancellation copy "Free until 24 hours before" driven by the product's policy, not hard-coded 24h), `src/components/product-section.tsx` (new section wrapper with anchor ids and scroll margin below sticky header+tabs).
- M4-T4: desktop booking card. Files: `src/components/booking-widget.tsx` (restyle only: terracotta Book now, steps variant, date, slot, pax steppers 44px, add-ons, live quote), `src/components/pax-stepper.tsx` (new reusable +/- control, 44px buttons, aria-live value).
- M4-T5: mobile sticky bar + sheet. Files: `src/components/mobile-book-bar.tsx` (new: fixed bottom, "From AED X" and "Check availability", respects safe-area inset, hides WhatsApp floating button and does not cover content: page gets bottom padding), `src/components/booking-widget.tsx` (accept `layout='sheet'`; open inside Dialog bottom sheet on <lg, internal scroll, sticky total + CTA).
- M4-T6: related products. Files: `src/components/product-related.tsx` (new, "More safaris you might like", reuse `package-card`), `src/app/[locale]/[category]/[slug]/page.tsx`.
- M4-T7: product copy. msg only.
- M4-T8: reviews block (only if review data exists, see Q3). Files: `src/components/product-reviews.tsx`. If owner has no review source yet, task is skipped and the rating line renders only when ratingCount > 0.

Acceptance: at 390 gallery swipes, counter updates; sticky mobile bar always visible, does not overlap footer or cookie banner (Tester scrolls to bottom); opening the sheet allows choosing date/slot/pax and shows live quote identical to desktop (compare numbers against `/v1/pricing/quote` response; TC-07/08/09/11 totals unchanged: AED 672.00, 572.70, 899.00, 324.00 on the seeded Golden Hour product if API present); infant adds 0; Book now adds to cart and header cart count increments; tab nav scrolls to the right section and highlights; "Save" toggles and updates header count; cancellation text shows product-specific hours (24 vs 72); no overflow; 44px targets; JSON-LD still valid (parse and check `@type` Product); map iframe not overflowing at 320; `/ar` mirrored; G1..G10.
Tests: Playwright `e2e/product.spec.ts` (@api for quote totals), unit test for any new pure helper (e.g. cancellation label function if extracted: `src/lib/cancellation-label.ts` + test, added to T3 only if it fits 3 files; else its own task M4-T3b).
Risk: overlaying sticky header + sticky tabs + sticky mobile bar on 320 height screens; iOS 100vh issues (use `dvh`).

### M5 Cart

Boards: `Cart.dc.html`, `CartMobile.dc.html`.
Route: `src/app/[locale]/cart/page.tsx`, `src/components/cart-checkout.tsx` (`CartView`).
Board: stepper (1 Cart, 2 Your details, 3 Payment, 4 Booked), H1 "Your cart", "2 trips, 5 seats", seat-hold timer banner, cart line cards (image, name, variant, date, pickup, pax lines with unit prices, add-on lines, free cancellation until..., Edit, Remove), "Make it even better" upsells (Private photographer, Front-row seats, Upgrade to a private 4x4), order summary with promo code, VAT, total, Checkout button, "Keep browsing safaris".

Existing: `CartView` fetches cart, promo apply/remove, remove item; holds start at checkout, NOT in cart (spec rule, TC-07 text). Board says "We are holding your seats until 18:42" in the cart. Business/behaviour conflict: Q5. Technical default: show hold timer only when a checkout hold exists; otherwise show reassurance copy without a countdown.
Upsells: need API support to add add-ons to an existing cart line (`PATCH /v1/cart/items/:id` exists; check DTO supports add-ons) else owner/Tech Lead decision.

Tasks:

- M5-T1: stepper component. Files: `src/components/checkout-steps.tsx` (new, shared by cart/checkout/confirmation, `current` prop, accessible `aria-current=step`, compact on 320), `src/components/hold-timer.tsx` (new, takes `expiresAt`, a11y `role=timer`, no ticking announcements).
- M5-T2: cart line card + summary. Files: `src/components/cart-line.tsx` (new), `src/components/order-summary.tsx` (new, reused by checkout and confirmation).
- M5-T3: `CartView` composition. Files: `src/components/cart-checkout.tsx` (CartView only; CheckoutForm untouched until M6), `src/app/[locale]/cart/page.tsx`. Mobile: summary collapses into a sticky bottom bar (total + Checkout button 48px) with expandable breakdown; desktop: sticky right column.
- M5-T4: upsells + empty state. Files: `src/components/cart-upsells.tsx` (add via existing cart item PATCH if supported; else hidden behind a feature flag `NEXT_PUBLIC_CART_UPSELLS`), `src/components/cart-empty.tsx` (board does not show empty state: design from tokens, CTA to safaris).
- M5-T5: copy. msg only.

Acceptance: line totals and subtotal equal `/v1/cart` response; promo `NOPE` leaves total unchanged and shows an inline error (board expectation; TC-12 says "screen does not show a promo error": update TC-12 in M13 - flag to owner Q5b? No: minor UX, Tech Lead decides: show a neutral inline message "Code not valid"); `WELCOME10` gives AED 24.90 off on AED 249 (total AED 224.10, VAT included AED 10.67); remove item updates count and badge; Edit goes back to the product with state; mobile sticky checkout bar visible, not covering last line; cart persists after reload (existing cookie `sa_guest`); empty state works; G1..G10.
Tests: Playwright `e2e/cart.spec.ts` (@api promo and totals), unit: `src/lib/cart-format.test.ts` if a formatting helper is added.
Risk: money display must use existing `Price`/currency; upsell prices from API only.

### M6 Checkout

Boards: `Checkout.dc.html`, `CheckoutMobile.dc.html`.
Route: `src/app/[locale]/checkout/page.tsx`, `CheckoutForm` in `cart-checkout.tsx` (lines ~152-306), Stripe via existing flow, dev adapter, pay on arrival.
Board: stepper at 2, H1 "Your details", timer, four numbered cards: Contact details (name, email, phone with country code), Who is travelling (traveller rows, Edit, Add a traveller; uses saved travellers for logged in users), Pickup (address/hotel, per-trip time, special requests), Payment (Pay now by card via Stripe page; "Pay on the day, only for trips in the next 30 days"), terms checkbox, Pay button; right column "Your trips" summary.

Tasks:

- M6-T1: form field kit. Files: `src/components/ui/field.tsx` (new: label, hint, error, 48px input, select, textarea, checkbox, radio card; used by all forms in M6 to M12), `src/components/ui/phone-field.tsx` (country select + number; keep current validation; country list small and static).
- M6-T2: sections 1 to 3. Files: `src/components/checkout-sections.tsx` (new: `ContactSection`, `TravellersSection`, `PickupSection` presentational with RHF `register`), `src/components/cart-checkout.tsx` (wire).
- M6-T3: payment section. Files: `src/components/checkout-payment.tsx` (new: card vs pay-on-the-day radio cards, shown only if `/v1/checkout/options` allows; dev adapter notice "local booking uses the dev payment adapter" when applicable; terms checkbox links to `/legal/terms` and `/legal/cancellation`), `src/components/cart-checkout.tsx`.
- M6-T4: page layout + mobile pay bar. Files: `src/app/[locale]/checkout/page.tsx`, `src/components/order-summary.tsx` (reuse; collapsible on mobile), `src/components/checkout-pay-bar.tsx` (sticky bottom with total and Pay 52px).
- M6-T5: validation and error states. Files: `src/lib/checkout-schema.ts` (zod schema extracted/kept; do not change server contract), `src/lib/checkout-schema.test.ts` (node test: required fields, email, phone, at least one adult, terms), `src/components/cart-checkout.tsx` (error summary with focus management).
- M6-T6: copy. msg only.

Acceptance: stepper shows step 2; all fields have labels, inputs >= 48px high with 16px font (prevents iOS zoom); keyboard order logical; errors announced (`aria-live`) and focus moves to first invalid field; country code select works; logged in user can pick saved travellers; guest checkout with dev adapter completes and redirects to confirmation with reference (TC-13 flow unchanged); pay-on-arrival option visible only when API says so, with the owner's wording (Q6); Stripe test mode (when keys exist) redirects and returns; hold expiry state shows "seats released" message and link back to the cart; sticky pay bar never covers the focused input (scroll-into-view padding); G1..G10.
Tests: `checkout-schema.test.ts`; Playwright `e2e/checkout.spec.ts` (@api: guest checkout with dev adapter; validation errors without API).
Risks: Stripe in checkout (hosted redirect or Elements?): keep whatever `CheckoutForm` does today, only restyle; never touch the amount (server recomputes). Phone input with country code must submit E.164 as today. Card UI shown on the board ("VISA MC Pay") is decorative; do not collect card data on our page unless Stripe Elements is already used.

### M7 Confirmation / order

Boards: `Confirmation.dc.html`, `ConfirmationMobile.dc.html`.
Route: `src/app/[locale]/orders/[reference]/page.tsx` + `OrderView` in `account-panels.tsx` (lines 261-334).
Board: stepper at 4 "Booked", H1 "You are booked, {name}.", payment received + email, big BOOKING REFERENCE, QR (works offline), Download voucher, Add to calendar, Share with your group, "Your trips" cards (pickup, pax, date, status), "What happens next" (3 items), Payment summary (promo, paid, card last4, VAT included), Download tax invoice, "Need to change something?" (WhatsApp, Manage booking), "While you are in Dubai" cross-sell cards.

Existing: order lookup, voucher PDF (`/v1/vouchers/:code/pdf`), calendar link (manual TC mentions), QR in voucher. Missing: tax invoice download (Q7 and API task), share, last4 display (needs payment data; show only if returned).

Tasks:

- M7-T1: extract `OrderView` into its own file. Files: `src/components/order-view.tsx` (new, moved code from `account-panels.tsx`), `src/components/account-panels.tsx` (remove it, re-export to avoid breaking imports).
- M7-T2: hero + reference + QR. Files: `src/components/order-confirmation-hero.tsx` (new: name, email, reference with Copy button 44px, QR image from existing voucher code endpoint or data URL; if no QR endpoint for web, generate using existing server QR in voucher: Developer checks; do not add a client QR dependency without Tech Lead OK), `src/components/order-view.tsx`.
- M7-T3: trips + next steps + payment panel. Files: `src/components/order-trips.tsx`, `src/components/order-next-steps.tsx` (new, static).
- M7-T4: actions: add to calendar (.ics generated client side from order data, `src/lib/ics.ts`), share (Web Share API with fallback copy link), tax invoice button (disabled with tooltip "coming soon" until API exists: Q7). Files: `src/lib/ics.ts`, `src/lib/ics.test.ts` (node test: valid VCALENDAR, Dubai TZ `Asia/Dubai`, escaping), `src/components/order-actions.tsx`.
- M7-T5: copy + cross-sell. Files: msg; cross-sell uses `package-card` (put in `order-view.tsx` only if <= 3 files else separate task).

Acceptance: after dev-adapter checkout the page shows reference matching `SA-` format, trips match order, QR scannable (decode with `jsqr` in test or check image present and non-empty), voucher link downloads a PDF (200, `application/pdf`), `.ics` downloads and parses, copy reference works, share falls back on desktop; refreshing the page keeps content (lookup by reference + email query as today); wrong email shows a friendly error not a stack trace; stepper step 4; `/ar` mirrored with reference and times in LTR spans; G1..G10.
Tests: `ics.test.ts`, Playwright `e2e/confirmation.spec.ts` (@api).
Risk: board shows "Paid ... Visa 4242" and a 5-step confirmation of two trips (multi-item orders): the order model supports multiple items; test with a 2-item cart.

### M8 Contact + Find booking

Boards: `Contact.dc.html`, `ContactMobile.dc.html`, `FindBooking.dc.html`, `FindBookingMobile.dc.html`.
Routes: `src/app/[locale]/contact/page.tsx` (existing, uses `MessageForm`), `src/app/[locale]/find-booking/page.tsx` (`FindBookingForm`).
Contact board: H1 "Talk to a real person, any time of day.", reply-time chips (WhatsApp 5 min, Phone right away, Email 2 hours), four contact cards (WhatsApp +971 50 418 2276, Call +971 4 321 7745 8am to 10pm, Email hello@safeadventures.ae, Visit us Al Quoz Industrial Area 3), message form (topic select, name, email, message), "Before you write" FAQ. All contact details in the board are treated as placeholders until confirmed (Q8); render through `site-settings` so the owner can edit in the admin CMS, falling back to bracket tokens.
Find booking board: two-column: "What you can do" list and form (reference "SA-...", email), "Have an account? Log in".

Tasks:

- M8-T1: contact cards + chips. Files: `src/components/contact-cards.tsx` (new, values from `useSiteSettings`/server settings), `src/app/[locale]/contact/page.tsx`.
- M8-T2: message form restyle. Files: `src/components/message-form.tsx` (`MessageForm` only; use `ui/field`, topic select; keep `POST /v1/contact`; success and error states), `src/components/contact-faq.tsx` (new).
- M8-T3: find booking. Files: `src/components/account-panels.tsx` (`FindBookingForm` restyle; reference input uppercase auto, `SA-` hint, inline errors), `src/app/[locale]/find-booking/page.tsx` (info panel and login prompt), `src/components/find-booking-help.tsx` (new, "What you can do").
- M8-T4: copy. msg only.

Acceptance: WhatsApp/phone/email links are `wa.me`, `tel:`, `mailto:` and >= 44px; phone numbers render LTR in `/ar`; form validates (email, required), submits (API up: success message; API down: error, not crash), double submit prevented; reference lookup success navigates to the order page; not found shows friendly message; honeypot/anti-spam existing behaviour retained; G1..G10.
Tests: Playwright `e2e/contact.spec.ts`, `e2e/find-booking.spec.ts` (@api for success).

### M9 Why us + Legal, Privacy, Terms

Boards: `WhyUs`, `WhyUsMobile`, `Legal`, `LegalMobile`, `Privacy`, `PrivacyMobile`, `Terms`, `TermsMobile`.
Routes: `why-us/[topic]` (topics today: safety, culture, nature, innovation, partners; board tabs: Safety, Culture, Nature, How we book, Travel agents), `legal/[slug]` (today: terms, privacy, cookies, cancellation, guidelines; boards: Terms of use, Privacy, Cookies, Cancellation and refunds, What to wear and bring).
Decisions: add `how-we-book` slug (maps to `innovation`? No: keep `innovation` as alias route redirect) and rename `partners` to display "Travel agents" linking to `/trade`; keep old slugs working via redirect or alias. Legal body text is LEGAL TEXT: the Developer copies board wording only as placeholder starter copy, flagged "starter copy, pending legal review" in a code comment, and the pages show the `Last updated` date from a constant. Final legal text, licence number "DTCM licence no. 1029384" (board) is a placeholder: render `[DTCM NO.]` (Q9). Nothing is invented.

Existing: pages render one paragraph per topic from messages. New layout needs structured content: sections with headings and TOC.
Technical decision: store long-form pages as typed content objects in `src/content/pages/<name>.ts` (`{ id, title: {en,ar}, sections: [{id, heading:{en,ar}, paragraphs:[{en,ar}] , list?}] }`), rendered by a shared `LongFormPage` component. Reason: avoids 600 more message keys and lets the admin CMS `text-overrides` stay unaffected. (Product rule 7 allows `{ en, ar }` stored copy.)

Tasks:

- M9-T1: long-form layout. Files: `src/components/long-form.tsx` (new: two-column: sticky TOC + content on lg, collapsible TOC on mobile, "In short" callout, last updated, read time, "Need help? WhatsApp" card, sibling-page nav "LEGAL: Terms, Privacy, Cookies, Cancellation, What to wear"), `src/lib/long-form.ts` (types + `readMinutes()` + `src/lib/long-form.test.ts`). 3 files.
- M9-T2: legal content + route. Files: `src/content/pages/legal.ts` (cancellation, terms, privacy, cookies, guidelines from boards `Legal`, `Terms`, `Privacy`, as placeholders), `src/app/[locale]/legal/[slug]/page.tsx`.
- M9-T3: why-us route + components. Files: `src/app/[locale]/why-us/[topic]/page.tsx`, `src/components/why-us.tsx` (hero with stats, "Six rules on every trip" grid, "What happens, and when" timeline, "The dune drive is not for everyone" callout, "More about how we work" topic cards, final CTA), `src/content/pages/why-us.ts`.
- M9-T4: copy for chrome. msg only (nav labels, headings, tab names, "In short", "Last updated", "min read").
- M9-T5: redirects/metadata. Files: `src/app/[locale]/why-us/page.tsx` (new redirect to `/why-us/safety`), `src/app/sitemap.ts` (add pages), `next.config` untouched.

Acceptance: each why-us tab and legal slug renders at 390/1440; TOC links scroll to headings and highlight; old slugs (`innovation`, `partners`) do not 404; unknown slug 404 page styled; measure text width <= 75ch; tables (if any) scroll inside container; no placeholder invented numbers: Tester greps for digits sequences in licence context and expects only bracket tokens; `/ar` pages render right-to-left with Arabic headings (Arabic legal text may be marked "translation pending" if owner has no Arabic legal copy: Q12); `lang`/metadata titles set; G1..G10.
Tests: `long-form.test.ts`; Playwright `e2e/static-pages.spec.ts` (all slugs x locales x widths).

### M10 Auth

Boards: `Login.dc.html`, `AuthForms.dc.html` (create account, forgot, reset), `AuthMobile.dc.html`.
Routes: `/login`, `/register`, `/forgot`, `/reset` (`AuthForm` in `account-panels.tsx` lines 16-130).
Board: split layout: left image panel with "Your next desert evening is a tap away.", right form (email, password with Show toggle, forgot link, Log in, Google sign-in (API has `POST /v1/auth/google`; needs client ID: Q10), "Create account" link). Mobile: single column, brand header, no image.

Tasks:

- M10-T1: extract auth form. Files: `src/components/auth-form.tsx` (moved from `account-panels.tsx`, same logic and API calls), `src/components/account-panels.tsx` (remove, re-export).
- M10-T2: auth layout. Files: `src/components/auth-shell.tsx` (new: split layout, image `photoSrc`, hidden on <lg), `src/app/[locale]/login/page.tsx` (and tiny updates to register/forgot/reset pages: that is 5 files, so register/forgot/reset pages are updated in T3).
- M10-T3: remaining pages. Files: `src/app/[locale]/register/page.tsx`, `src/app/[locale]/forgot/page.tsx`, `src/app/[locale]/reset/page.tsx`.
- M10-T4: form restyle + copy. Files: `src/components/auth-form.tsx` (fields via `ui/field`, password show/hide toggle 44px, strength hint, `autocomplete` attributes, error states, success state for forgot/reset), msg (2). That is 3 files.

Acceptance: login success (seeded admin or a registered user) sets cookies and redirects to `/account` (or `next` param); wrong password shows error without revealing which field; Show/Hide toggles; autofill attributes present (`autocomplete=email|current-password|new-password`); inputs 16px font; forgot always shows generic success; reset with invalid token shows error; Google button hidden unless client ID env set; Enter submits; `/ar` mirrored (input direction for email stays LTR via `dir=ltr` on email/password inputs); G1..G10.
Tests: Playwright `e2e/auth.spec.ts` (@api).

### M11 Account + Wishlist

Boards: `Account`, `AccountMobile`, `Wishlist`, `WishlistMobile`.
Routes: `/account`, `/wishlist` (`AccountView`, `WishlistView`).
Board: left sidebar (avatar initials, name, member since, Bookings/Wishlist/Saved travellers counts, Profile and settings, Log out, WhatsApp help card); main: "Hi Sophie, 23 days to go." with Upcoming/Past tabs, trip cards (days-to-go badge, reference, amount paid, status, date, pickup, pax, free cancellation until..., Voucher / Change date / Cancel), Past trips (review stars, Write a review, Book again, Download all receipts), "Find a guest booking" link. Wishlist: header "Your wishlist", "3 experiences. We tell you when seats run low.", Share list, date/guests summary, package cards with remove heart. Mobile: sidebar becomes a top tab bar.

Gaps: Change date (no API: Q11, show button as WhatsApp deep link prefilled with the reference until a change-date endpoint exists: technical interim), Write a review (no review API in Phase 1: Q3), "tell you when seats run low" notifications (not built; copy must not promise it unless owner confirms: Q13), Download all receipts (no API; hide), Share list (Web Share or copy link with `?ids=`), member since (user `createdAt`).
Wishlist data: guests use `sa_wishlist` localStorage; logged in uses `/v1/me/wishlist` (exists, with merge).

Tasks:

- M11-T1: extract views. Files: `src/components/account-view.tsx`, `src/components/wishlist-view.tsx` (moved logic from `account-panels.tsx`), `src/components/account-panels.tsx` (becomes thin re-export; deleted in M13).
- M11-T2: account shell. Files: `src/components/account-shell.tsx` (new: sidebar desktop, scrollable tab bar mobile with 44px tabs), `src/app/[locale]/account/page.tsx`, `src/app/[locale]/wishlist/page.tsx`.
- M11-T3: trips list. Files: `src/components/account-trips.tsx` (new: Upcoming/Past tabs, trip card, days-to-go helper), `src/lib/trip-dates.ts` + `src/lib/trip-dates.test.ts` (node: days-to-go in `Asia/Dubai`, free cancellation until computed from policy hours, past/upcoming split).
- M11-T4: wishlist grid + travellers. Files: `src/components/wishlist-view.tsx` (restyle with `package-card`, empty state, share), `src/components/saved-travellers.tsx` (new: list/add/delete using existing `/v1/me/travellers`), `src/components/profile-panel.tsx` (new: `PATCH /v1/me`, delete account `DELETE /v1/me` with confirm dialog).
- M11-T5: copy. msg only.

Acceptance: logged-out visit to `/account` redirects/prompts login; with a user having 2 orders list splits upcoming/past; days-to-go correct for Dubai TZ (unit test); Cancel shows refund preview then calls existing cancel endpoint (TC cancel flows unchanged); Voucher downloads PDF; wishlist add/remove from product page reflects here and in header count; guest wishlist merges after login (existing); empty states; travellers add/delete; profile save; delete account confirm requires typing or second click; `/ar` mirrored; G1..G10.
Tests: `trip-dates.test.ts`; Playwright `e2e/account.spec.ts` (@api).

### M12 Trade + Trade login

Boards: `Trade`, `TradeMobile`, `TradeLogin`, `TradeLoginMobile`.
Routes: `/trade` (existing page + `TradeForm`, `POST /v1/partners/apply`), `/trade/login` (new).
Board Trade: hero "Sell Dubai's safest desert safaris" with stats (38 hotels and agents, 10 to 15% commission or net rates, 1 day to approve), CTAs Apply / Partner log in, "Who it is for" 3 cards (concierges, agents, corporate), "Selling in three steps", "What every partner gets", application form "Open a trade account". All numbers (38, 10 to 15%, 10% commission, 1 day, 30-day invoicing, 20 to 300 guests) are business claims: Q4. Until answered render them from a content object flagged placeholder, shown in the Tester's list.
Board TradeLogin: "Partner log in", work email, password, Show, Forgot password, keep me logged in, Log in; side panel "Everything your desk needs, in one place". The partner portal itself does not exist (spec Phase 6). Technical decision: trade login reuses `POST /v1/auth/login`; users with role `partner` go to `/account` (interim) with a notice; there is no portal in Phase 1. Owner decides if the login page should ship before the portal (Q4b).

Tasks:

- M12-T1: trade content + page. Files: `src/content/pages/trade.ts` (typed `{en,ar}` content), `src/components/trade-landing.tsx` (new, sections), `src/app/[locale]/trade/page.tsx`.
- M12-T2: trade application form. Files: `src/components/message-form.tsx` (`TradeForm` restyle with `ui/field`: company, contact, email, phone, licence number optional (label "Trade licence number", no value invented), type select, message; keep API payload), `src/components/trade-form-success.tsx` (new).
- M12-T3: trade login. Files: `src/app/[locale]/trade/login/page.tsx` (new), `src/components/auth-form.tsx` (add `variant='trade'`: copy, link to apply, no social login, role check message), `src/components/auth-shell.tsx` (variant panel).
- M12-T4: copy. msg only.

Acceptance: stats blocks stack at 390 (2x2 or 1 col) without overflow; both CTAs work; form validation and submit to `/v1/partners/apply` success state; login page works with a partner test user (seed? Tester creates via API if seed has none: report to Tech Lead if missing); Arabic mirrored; G1..G10.
Tests: Playwright `e2e/trade.spec.ts` (@api for submit).

### M13 Hardening and cleanup

- M13-T1: RTL sweep. Files: whichever the Tester's defects list names (split per 3 files); grep for physical utilities (`\b(ml|mr|pl|pr|left|right|text-left|text-right|rounded-l|rounded-r)-`) in `src/components` and `src/app` and fix; no arbitrary exceptions without comment.
- M13-T2: a11y + performance pass. Files: as needed; run axe (`@axe-core/playwright`, add as devDependency in `package.json`) on all Phase 1 routes in `e2e/a11y.spec.ts` (serious/critical violations = 0); image `sizes` audit.
- M13-T3: dead code removal. Files: delete unused `landing/gallery.tsx`, `video.tsx`, `intro.tsx`, `motion.tsx`, `effects.tsx` Preloader, legacy tokens/aliases in `tailwind.config.ts` and `globals.css` (repo-wide grep proves unused; admin still uses some: keep what admin needs and list them for Phase 2), `button.tsx` legacy aliases.
- M13-T4: docs. Files: `docs/TEST_CASES.md` (update web cases TC-01 to TC-06 and screen-only checks, add e2e commands), `README.md` (e2e commands), `docs/PROJECT_SPEC.md` (decision log: new design system, rule 9 colour rule changed from "Sunset orange only for Book now/Checkout/Pay" to terracotta system: needs owner OK, Q15).
- M13-T5: final regression. No code: Tester runs full e2e (all widths, both locales), `pnpm lint typecheck test build`, API suite, manual walk of TC-01 to TC-32 screen steps; Tech Lead signs off.

---

## 5. Task ownership checklist template (Developer fills per task)

```
Task: Mx-Ty
Files touched (<=3):
Commands run: typecheck / lint / test / e2e (which spec)
Screens checked (widths, locales):
Open issues / questions:
```

## 6. Tester report template

```
Module: Mx    Result: PASS | FAIL
G1..G10: pass/fail each, with width/locale for fails
Board comparison: section list with pass/fail (board file and width)
Defects: numbered, each with route, width, locale, steps, expected, actual, screenshot path
```

## 7. Risks and mitigations

1. Arabic RTL: carousels, scroll-snap, drawer side, arrows, mixed LTR content (phone, reference, prices, AED). Use logical utilities, `dir=ltr` spans, test in Playwright with `locale=ar` at all widths. Only Home has an Arabic board; others are by mirroring (Q12).
2. Stripe in checkout: do not alter the payment adapter or amounts; verify with dev adapter in CI and with Stripe test keys manually (owner supplies keys). Redirect/return URLs must keep locale.
3. Existing tests/docs: API e2e unaffected (no API changes in Phase 1 except possibly M7/M11 optional endpoints, each needs Tech Lead approval); `TEST_CASES.md` wording becomes stale (M13-T4); text-overrides keys must not be renamed.
4. Header overflow (known board bug): solved by drawer below 1280; Tester verifies 1156 and 1280 explicitly.
5. Terracotta contrast: #D2612C on white is 3.7:1; use `terracotta-deep` for small text/links; white text on terracotta fill is 3.7:1 too: Book now labels must be >= 16px semibold (large-text rule needs 18.66px bold or 24px regular for 3:1: board uses 15px semibold: Tech Lead decision: set button label to 16px/700 and darken fill on hover only; if Tester's axe flags AA, switch fills to #B4531F. Owner informed in Q15).
6. Board data differs from the repo catalog (prices, six safaris vs many products): render API/catalog data only.
7. Mobile viewport 320: stat rows, chips and tables are the usual overflow sources: each module's test checks them.
8. Board images `/_blob/` must never leak into code.
9. Playwright browsers in the sandbox (proxy): see M0 risk.
10. Large Next page bundles from the `motion` library: keep motion only where needed, respect reduced motion.
11. Hydration issues from time-dependent UI (hold timer, days-to-go): compute on client after mount.
12. Pre-existing `Preloader`/intro removal changes the site's first impression: Q14.

---

## 8. Phase 2: Admin (module level only, to be detailed after Phase 1 PASS)

Boards: `AdminDashboard`, `AdminBookings`, `AdminBooking`, `AdminBookingMobile`, `AdminTours`, `AdminCalendar`, `AdminCalendarMobile`, `AdminCustomers`, `AdminPartners`, `AdminPayments`, `AdminReviews`, `AdminReviewsMobile`, `AdminPromos`, `AdminPromosMobile`, `AdminTeam`, `AdminSettings`, `AdminTodayMobile`, `AdminRefundsMobile` (18 screens). Admin `.card` uses `box-sizing: border-box`.
Existing: `/admin` route group with `admin-console.tsx` (1077 lines), `admin-kit.tsx`, `admin-journal.tsx`, `admin-text.tsx`, `admin-home-content.tsx`; API: summary, orders (+cancel, notes), products, audit, catalog products CRUD/duplicate, categories, site settings, posts, assets.

| Module                                 | Screens                                                             | Needs                                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| A0 Admin shell and kit                 | layout, sidebar/top bar, tables, cards, badges, filters, mobile nav | split `admin-console.tsx` into routes (`/admin/*`), shared kit, role guard                                 |
| A1 Dashboard + Today (mobile)          | AdminDashboard, AdminTodayMobile                                    | existing `summary`; new endpoints for revenue series, today's pickups                                      |
| A2 Bookings + Booking detail (+mobile) | AdminBookings, AdminBooking, AdminBookingMobile                     | list filters/search/pagination, notes (exists), amend/resend voucher (new)                                 |
| A3 Tours                               | AdminTours                                                          | catalog CRUD exists (`PATCH/duplicate/DELETE`), add create, media upload (`POST /assets` exists, R2 later) |
| A4 Calendar (+mobile)                  | AdminCalendar, AdminCalendarMobile                                  | inventory read/write endpoints (new; Phase 4 in spec)                                                      |
| A5 Customers + Partners                | AdminCustomers, AdminPartners                                       | customers list (new), partners (applications exist; approve/commission new: Q4)                            |
| A6 Payments + Refunds (mobile)         | AdminPayments, AdminRefundsMobile                                   | payments list, refund action exists via cancel/refund; rules Q (refund policy)                             |
| A7 Reviews (+mobile)                   | AdminReviews, AdminReviewsMobile                                    | reviews collection and moderation (new: spec Phase 5; Q3)                                                  |
| A8 Promos (+mobile)                    | AdminPromos, AdminPromosMobile                                      | promo CRUD API (codes exist in seed only)                                                                  |
| A9 Team + Settings                     | AdminTeam, AdminSettings                                            | staff users/roles (new), site settings (exists)                                                            |

Each admin module will get the same G-checks (desktop 1440 table layouts; mobile screens at 390 only where a Mobile board exists, other admin screens must at least not overflow at 1024 and degrade to scrollable tables).

---

## 9. Questions for the owner (business decisions, NOT decided by agents)

1. Scope of services: boards show desert safaris only. The repo still has rent-a-car with driver, airport transfers, and other categories in routing and the sitemap. Keep them reachable (and where in navigation), hide them, or remove?
2. Real catalog vs board catalog: boards show six safaris and prices (Evening AED 129, Morning AED 549 (or 149 on home, the boards disagree), Overnight AED 399, VIP AED 329, Balloon combo AED 1,295, Extreme AED 599, child AED 99, add-ons 250/60/441). Which prices, product names, durations, pickup times and "28 experiences" list are real? Should the seed/CMS catalog be changed to match? (Prices and policies are yours.)
3. Social proof and reviews: are "4.9 from 1,284 Google reviews", "180,000+ guests since 2014", "12 years", the review quotes (Sophie M., Ahmed K., Priya S.) real? Can we show Google/Tripadvisor review counts, and do you want an on-site review feature (write a review, moderation)? Until answered the Developer marks these as placeholders and the Tester lists them.
4. Trade programme: are "38 hotels and agents", "10 to 15% commission, or net rates", "10% concierge commission", "1 day to approve", "30-day invoicing", "private camps 20 to 300 guests" real terms? Q4b: should the partner login page go live before a partner portal exists, and where should a logged-in partner land?
5. Seat hold: boards show the hold timer ("holding your seats until 18:42, 14 minutes") in the cart, but the current rule starts holds at checkout, not at add-to-cart. Keep current rule (timer on checkout only), or hold from cart (policy and inventory impact)? Q5b: promo code error display wording.
6. Pay on the day: the board offers "Pay on the day ... only for trips in the next 30 days". Is that the policy (30 days? cash or card? any deposit?) and should it be on for all safaris?
7. Tax invoice: confirm the tax invoice PDF is required, plus its legal content ([TRN], VAT number format, company legal name). Payment details shown on confirmation (card brand and last 4) acceptable?
8. Contact details: WhatsApp +971 50 418 2276, phone +971 4 321 7745, email hello@safeadventures.ae, office Al Quoz Industrial Area 3 and hours (8 am to 10 pm, Sun to Thu 9 to 6), reply times (5 min, 2 hours): which are real? Supply final `[OFFICE ADDRESS]`.
9. Licensing and legal identifiers: `[DTCM NO.]` (board shows "DTCM licence no. 1029384"), `[LICENCE NO.]`, `[TRN]`, company legal name and registered address. Who supplies the final Terms, Privacy, Cookies, Cancellation and "What to wear" text? (Board text is starter copy only and must be reviewed by UAE counsel.)
10. Social login: Google (and Apple) sign-in needs client IDs; include or hide the buttons at launch?
11. Change booking: boards promise "Change the date", "Change pickup", "Add or remove guests (pay or refund the difference)", and account "Change date". There is no such API. Build in Phase 1/2 (needs pricing and fee rules: free until when, fees, difference handling), or keep as "message us on WhatsApp" for now?
12. Arabic: only Home has an Arabic board. Approve Arabic wording for all other pages (translator needed?) and Arabic legal text (or ship Arabic legal as "English version prevails" notice)?
13. Notifications: board promises "We tell you when seats run low" (wishlist) and "Your driver messages you on WhatsApp the evening before and 15 minutes before pickup". Are these real services? If not, copy will be removed.
14. Existing brand extras: keep or drop the page preloader, sand transition, film grain, video/gallery sections and the service-chooser intro? (Default plan: drop; boards do not show them.)
15. Colour rule: spec rule 9 says orange is only for Book now/Checkout/Pay; the new palette uses terracotta more broadly, and white on #D2612C is below AA for small text. Approve the new rule and the plan to use `#B4531F` for small text and for fills if accessibility testing requires.
16. Free-cancellation wording: copy states "on most safaris" with 24 h (most trips) and 72 h (balloon, overnight): confirm which products are 72 h and that the per-product policy fields in the catalog are the source of truth.
17. Currency, VAT and totals shown on boards (VAT included AED 145.10 on AED 3,047, i.e. 5%) are illustrative: confirm 5% VAT inclusive stays.
18. WhatsApp default message text and the business hours for support ("24/7") claims.
19. Quick-booking form: the old WhatsApp quick-booking form was removed from home (board has none). Do you want any quick-booking form elsewhere on the site?
20. Home package audience tags (Family/Couples/Thrill-seekers/Luxury/Overnight) and hero tab to product mapping (incl. a distinct dune-bashing product) need owner confirmation.

---

## 10. Task count (Phase 1)

M0: 4, M1: 11, M2: 10 (T4 split into T4/T4b, T9 may split), M3: 6, M4: 8, M5: 5, M6: 6, M7: 5, M8: 4, M9: 5, M10: 4, M11: 5, M12: 4, M13: 5. Total about 82 tasks, each <= 3 files.

## 11. Kick-off order for the Developer

M0-T1, M0-T2, M0-T3, M0-T4, then M1-T1 to M1-T11 in listed order (T1 tokens, T2 fonts and layout, T3 Button before any page work), then Tester validation of M0 and M1 together before starting M2.
