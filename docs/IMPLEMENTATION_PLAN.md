# Safe Adventures: website redesign implementation plan

Author: Tech Lead. Status: ready for hand-over to Developer and Tester agents.
Branch: one working branch, never merged by the agents. Commit per task (conventional commits, repo has commitlint).

Board folder (read-only reference): `docs/design/boards/*.dc.html` (open with Playwright; the boards win over any plan wording). `canvas.json` was NOT present in the local copy; the board list below comes from the file names. Ignore `Style`, `ConceptA/B/C`. Board images use `/_blob/<id>`; keep using the repo photos in `apps/web/public/images` (via `photoSrc` in `apps/web/src/lib/media.ts`).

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

Boards (read at 1440 and 390 before every task; the boards win over this text): `Category.dc.html` (1440), `CategoryMobile.dc.html` (390; shows two states side by side: LIST and FILTERS OPEN).
Routes: `src/app/[locale]/[category]/page.tsx` (existing, 234 lines, API filters city/price/style). The board is designed for the desert safaris category only.

Board sections, in order (corrected after a board audit; items marked D = desktop only, M = mobile only):

1. Breadcrumb "Home / Desert safaris" on a peach band (D and M).
2. H1 "Desert safaris in Dubai" + lead. D: lead is a 3-line paragraph (24 h / 72 h cancellation wording). M: one short line "Free hotel pickup and free cancellation on all six." (copy differs by breakpoint: two message keys).
3. Stats. D: three stats at the end side of the band: "4.9 ★ / 1,284 Google reviews", "180,000+ / guests since 2014", "AED 129 / lowest price, per person". M: ONE line "★ 4.9 · 1,284 reviews"; the other two stats and the "guests" figure are NOT shown on mobile.
4. Category chips with counts (All safaris 6, Evening 2, Morning 1, Overnight 1, Private 1, Balloon 1, Adventure 1) in the band under the lead. M: same chips, one horizontally scrollable row (clipped at the edge, no wrap). Counts are computed from data.
5. D: two-column body, 272px sidebar + results. Sidebar order: "Filters" + "Clear all"; Price per person (dual slider + two AED inputs, 100 to 900); Duration checkboxes with counts (Up to 4 hours, 4 to 7 hours, Overnight); Style checkboxes with counts (Shared, Private, VIP); Good to have toggles (Free cancellation, Instant confirmation, Hotel pickup); Rating checkboxes with counts (4.5 and up, 4.0 and up); then the dark "Not sure which one?" card with a green "Ask on WhatsApp" button INSIDE the sidebar (it is not a panel below the list). Each group header has a collapse chevron.
6. D results header: "6 safaris for Fri, 9 Jan · 3 guests" on the start side; on the end side a date+guests button ("Fri, 9 Jan · 3 guests") and "Sort: Recommended" select. Below it a row of removable active-filter tags (x on each). Cards: 3-column grid.
7. M toolbar (under the chips): "Filters" button with an orange count badge, "Recommended" sort select, and a square calendar icon button (date/guests). Then "6 safaris · Fri, 9 Jan · 3 guests". Cards: ONE column. There is no active-tag row and no sidebar on mobile.
8. M filter sheet (FILTERS OPEN state): bottom sheet with drag handle, X close, centred title "Filters", "Clear all"; groups are pill toggles, not checkboxes: Trip type (Evening, Morning, Overnight, Private, Balloon, Adventure), Price per person ("AED 100 - 900" + slider), Duration pills, Style pills, then three toggle rows (Free cancellation, Instant confirmation, Hotel pickup); sticky orange "Show 4 safaris" button. The mobile sheet has NO Rating group (desktop only).
9. Package card (both breakpoints): photo with heart (wishlist) at the top end, optional pill at the top start ("Most popular" with star on Evening, "Private" on VIP); meta line "clock 4 hrs · seat Pickup 8 AM"; title; "star 4.9 (386 reviews)"; divider; three check-marked inclusions and a fourth line that is either "+N more included" or a short optional line (e.g. "Quad bike optional") rendered without a tick; footer: "From" / "AED 549" / "VAT included" on the start, orange "Check availability" pill on the end.
10. D only, below the grid: centred line "You have seen all 6 safaris. Looking for quad bikes or buggies? See all 28 experiences" (link). Then "SIDE BY SIDE / Compare the six safaris" table (columns Package, Time out, Pickup, Food, Car, From per person; six rows). The compare table is NOT on the mobile board: hide it below `md` (do not build stacked cards).
11. Both: "BEFORE YOU BOOK / Which safari is right for us?" with a short paragraph and a 3-item accordion (Can I change my date? open by default on D, "Where do you pick up from?", "What if the weather is bad?"). D: heading left, accordion right (two columns). M: stacked, with the dark "Not sure which one?" card + WhatsApp button placed ABOVE this section (the sidebar card moves into the flow).

Corrections made to the earlier plan text: the earlier text put the WhatsApp panel at the bottom and gave mobile a stacked compare table and a rating filter; the boards do not. "Guide" is an accordion, not an article. The board has a date/guests control and removable filter tags, which the earlier text omitted.

Existing: `[category]/page.tsx` filters server-side by city/price/style. Seed products carry `variants[].kind` (shared/private/vip), `variants[].slots` (pickup times), `durationMinutes`, `ratingAvg`, `ratingCount`, `confirmationType`, `cancellation` (kind, hours), `safari.section` (evening, morning, buggy, quad, overnight, private, camel, balloon, dinner, trips), `safari.tags`. All board filters except "hotel pickup" can be derived from these on the client (hotel pickup: derive from `pickupZones.length > 0`, Q22). Do NOT change the API in Phase 1 without Tech Lead approval.

Technical decisions:

- Chip to data mapping lives in ONE pure function `categoryChip(product)`: Evening = section evening; Morning = morning; Overnight = overnight; Private = private; Balloon = balloon; Adventure = buggy or quad. Sections camel, dinner and trips have no chip: they appear under "All" only (Q21).
- Date and guests control: it only carries `date` and `pax` as query params to the product page ("Check availability" link keeps them) and shows the summary text; it does not filter by availability (no list-availability API). Default: no date selected, the summary line is "Any date · 2 guests" until set.
- Sort options: Recommended (catalog `order`), Price low to high, Price high to low, Rating, Duration.
- Rating filter counts and "Most popular" pill: pill = highest `ratingCount` among products with ratingCount >= 1 in the list, or `safari.label`; real data only.

Defaults until the owner answers Q21 to Q26 (coordinator decision; each must be switchable in one place: one content constant in `src/content/desert.ts` or a `data-placeholder` marker):

- Q21: chips Evening, Morning, Overnight, Private, Balloon, Adventure (buggy and quad = Adventure); camel, dinner, trips only under "All".
- Q22: "Hotel pickup" filter and card line only where the catalog says so (`pickupZones.length > 0`); "Instant confirmation" from `confirmationType`.
- Q23: no Food column; Car column only if derived from variant kind is reliable, else omit it too.
- Q24: no per-product reviews and no Reviews tab (M4-T8 skipped).
- Q25: header stats rendered as bracket placeholders with `data-placeholder` (same method as M2); never invent figures.
- Q26: omit the "driver messages you" sentence.

Tasks (each <= 3 files; order T2, T1, T3a, T3b, T4, T5, T6):

- M3-T2 (first): listing filter logic. Files: `src/lib/listing-filters.ts` (pure: `categoryChip`, duration bucket (<=240 min, 241 to 420, overnight = >= 720), style from variants, toggles, rating, price range over the lowest adult price, sort, counts per option, active-filter list), `src/lib/listing-filters.test.ts`.
- M3-T1: card. Files: `src/components/package-card.tsx`, `src/components/package-card-skeleton.tsx`. Board card as item 9 above; heart uses the existing wish component.
- M3-T3a: range slider. Files: `src/components/range-slider.tsx` (two thumbs, keyboard, 44px touch area, logical positioning for RTL).
- M3-T3b: filter UI. Files: `src/components/listing-filters.tsx` (D sidebar with collapsible groups and the WhatsApp card; M Dialog bottom sheet with pill groups, "Show N safaris" 48px sticky button, count badge on the trigger), `src/components/listing-active-tags.tsx` (D removable tags row).
- M3-T4: page. Files: `src/app/[locale]/[category]/page.tsx`, `src/components/listing-header.tsx` (peach band: breadcrumb, H1, lead, stats D/M variants, chips). The "Check availability" link and date/guests control sit in the page and header files (date button may be a small inline component in `listing-header.tsx`).
- M3-T5: compare + guide. Files: `src/components/compare-table.tsx` (D only, `hidden md:block`; real data columns: time out = duration, pickup = first slot, food/car from variant kind and inclusions, see Q23), `src/components/safari-guide.tsx` (heading + accordion, Radix Accordion, triggers >= 44px).
- M3-T6: copy. `messages/en.json`, `messages/ar.json` (Arabic wording: owner approval, Q12).

Acceptance (all measured against the boards at 1440 and 390):

- 1440: peach band with breadcrumb, H1, three stats at the end side and chip row; 272px sidebar visible with the group order in item 5 and the dark WhatsApp card; 3-column grid; removable tags row; date/guests and sort controls. Chips show counts computed from data (change the seed and the counts change). At 1024 sidebar stays visible only if >= lg, else the "Filters" button.
- 390: no sidebar; toolbar shows "Filters" (>= 44px) with a count badge, sort, calendar button (>= 44px); one-column cards; the sheet has the groups in item 8 (no Rating), "Show N safaris" shows the live count; X and "Clear all" work; Esc closes; no compare table; WhatsApp card above "Which safari is right for us?".
- Applying filters updates count, list and tags; "Clear all" resets; empty state with a clear button; each sort option reorders (unit tested); slider min/max operable by keyboard; counts per option update with the other active filters.
- Categories other than desert-safaris (still routed, Q1) render without the board layout and do not crash.
- `/ar` mirrored (sidebar on the right, chevrons mirrored, slider fills from the right); G1..G10.
  Tests: `listing-filters.test.ts`; Playwright `e2e/category.spec.ts` (filter, sheet, clear, empty state, overflow x5 widths x2 locales).
  Risk: board shows 6 safaris, seed has about 20 products; chip and filter counts must come from data, never hard-coded. Do not copy board prices, names or review counts into code.

### M4 Product page

Boards (read at 1440 and 390 before every task; the boards win): `Product.dc.html` (1440), `ProductMobile.dc.html` (390; three states side by side: A product page, B booking sheet three steps, C added to cart).
Route: `src/app/[locale]/[category]/[slug]/page.tsx`, `src/components/product-view.tsx` (232 lines), `src/components/booking-widget.tsx` (274 lines).

Board sections, in order (D = desktop, M = mobile):

1. D: breadcrumb with arrow separators "Home -> Desert safaris -> <product>". M: NO breadcrumb; a back link "<- Desert safaris" above the gallery.
2. Badge row: category pill ("EVENING SAFARI"), "FREE CANCELLATION" (with tick), D also "INSTANT CONFIRMATION". M shows only the first two.
3. H1 + one-line summary. D: rating line "star 4.8 · 412 reviews" and a "Save" pill button on the end side of the summary row. M: rating line below the summary; there is NO Save text button; the heart sits on the gallery photo.
4. Gallery. D: ONE large image on the start side + TWO stacked images on the end side (not a 1+4 grid), with "Show all photos" button inside the large image bottom end. M: one full-width swipeable image with the heart over it; the board shows no counter or dots (a small "1/N" counter is allowed as an accessibility addition by the Tech Lead; it is not compared against the board).
5. Facts row, four items with icons: PICKUP "From 14:30", DURATION "About 7 hours", GUIDES SPEAK "English · Arabic", CANCELLATION "Free until 24 hours before" (M: "Free until 24h before"). D: one row of four in a bordered strip. M: 2x2 grid of cards.
6. Tab nav (sticky). D: pills Overview, Itinerary, What is included, Good to know, More safaris (5, no Reviews). M: pills Overview, Itinerary, Included, Good to know, Reviews (horizontal scroll, clipped at the edge; there is no "More safaris" tab).
7. Overview: H2 "A full evening in the red dunes." + paragraph + three highlight cards (icon + one sentence; D three columns, M stacked rows).
8. Itinerary: H2 "How the evening unfolds." vertical timeline of five steps with teal dots and a connecting line (title + one sentence).
9. What is included: H2; two cards, INCLUDED (ticks, five items) and NOT INCLUDED (dashes, grey card). D side by side, M stacked.
10. Good to know: H2 + accordion rows: Important information (open by default, two paragraphs), What to bring, Meeting point and pickup zones, Safety standards, Cancellation policy, plus product FAQ rows (e.g. "Can we skip the dune drive?"). The map lives inside "Meeting point and pickup zones", not as a separate section.
11. M ONLY: "What guests say." block: big rating "4.8", "412 reviews for this safari", three review cards (initial avatar, name, country · month, source badge Google or Tripadvisor, trip tag). The desktop board has NO reviews block (Q3, Q24).
12. "More safaris you might like." D: heading + "See all six packages ->" link, three simple cards (photo, title, "From AED X"). M: the same cards, TWO only, stacked or short row, no "see all" link shown.
13. D booking card, sticky in the end column from the tab row down (spans overview to itinerary height): header "From AED 129 / guest, VAT included" + green "Free cancellation" tag; step 1 "Choose your option" (radio cards: variant name, sub line, price; Shared 4x4 seat, Private 4x4 per vehicle); step 2 "Pick a date and time" (DATE select, PICKUP TIME select); step 3 "Who is coming?" (Adults 12+, Children 3 to 11, Infants 0 to 2 free; circular 44px -/+ steppers); dashed "Add extras: quad bike, photo set / from AED 75" row; summary lines ("2 adults x AED 129 ... AED 258", "Hotel pickup Free"); "Total VAT included AED 258"; orange "Add to cart"; outline "Ask a question on WhatsApp"; footnote "Secure checkout · Instant confirmation".
14. M sticky bottom bar (state A): "FROM AED 129" on the start side, orange "Check availability" pill (with arrow icon) and a round green WhatsApp button. It sits above the footer's end and must not cover the cookie banner.
15. M booking sheet (state B): bottom sheet with handle, title "Book your safari", X; step 1 options; step 2 "Pick a date" = four day chips (THU 17, FRI 18, SAT 19, SUN 20) + dashed "More" calendar button, then the line "Pickup from 14:30. Your driver messages you the evening before." (Q13); step 3 guests with steppers (list scrolls inside the sheet, total stays pinned); sticky footer "Total / 2 adults x AED 129, VAT included / AED 258" with orange "Add to cart" and a round green WhatsApp button. Add-ons row is inside the scroll area.
16. M added-to-cart sheet (state C, not in the earlier plan): sheet "Added to your cart" with tick; mini card (thumbnail, product title, "Shared 4x4 seat · Sat 19 Dec · 14:30", "2 adults", AED 258); orange "Go to checkout"; underlined "Keep browsing safaris"; divider; green full-width "Questions? Ask on WhatsApp". D has no such sheet on the board: after "Add to cart" on desktop keep the current behaviour (header cart count increments); the Developer may reuse the same sheet on desktop (technical decision: yes, reuse it on all breakpoints, one component).

Corrections made to the earlier plan text: gallery is 1 large + 2 stacked, not 1+4; M has a back link, no breadcrumb, no Save button, no "More safaris" tab but a Reviews tab; the desktop tab names are "What is included" (D) / "Included" (M); reviews exist on the mobile board only; the date step is day chips on mobile and a select on desktop; an added-to-cart sheet exists; the map is inside an accordion row; the facts row is a 2x2 grid on mobile; "Save" is a heart on mobile.

Existing: all data and sections (JSON-LD, itinerary, inclusions, FAQ, map, cancellation, related) are rendered today; `BookingWidget` does quote/availability/add to cart with variants, date, slot, pax, add-ons; the mobile sticky bar exists (`md:hidden`). Seed products have `languages`, `durationMinutes`, `confirmationType`, `cancellation.hours`, `variants[].slots`, `highlights`, `itinerary`, `inclusions`, `exclusions`, `whatToBring`, `importantInfo`, `safetyStandards`, `pickupZones`, `faqs`, `ratingAvg`, `ratingCount`.

Tasks (each <= 3 files; M4-T3b and T5b are splits):

- M4-T1: gallery. Files: `src/components/product-gallery.tsx` (D 1+2 grid, M snap carousel, "Show all photos" lightbox with Radix Dialog), `src/components/experience-photo.tsx` (only if needed).
- M4-T2: header + facts + tabs. Files: `src/components/product-header.tsx` (back link M / breadcrumb D, badges, H1, summary, rating, Save D via `save-wish.tsx`, facts row with D strip / M 2x2), `src/components/product-tabs.tsx` (sticky; D tab set and M tab set differ: pass the list from the page; scrollspy; 44px).
- M4-T3a: sections. Files: `src/components/product-view.tsx` (compose items 7 to 10 and 12), `src/components/product-section.tsx` (anchor ids, scroll margin below sticky header + tabs).
- M4-T3b: pure helper. Files: `src/lib/cancellation-label.ts` + `src/lib/cancellation-label.test.ts` ("Free until 24 hours before" / short "24h before" variant driven by the product policy: free_until_hours, partial, non_refundable).
- M4-T4: desktop booking card. Files: `src/components/booking-widget.tsx` (restyle to item 13; logic unchanged), `src/components/pax-stepper.tsx` (new: 44px circular -/+, aria-live value, min/max).
- M4-T5a: mobile bar. Files: `src/components/mobile-book-bar.tsx` (item 14; safe-area inset; page bottom padding; hides the floating WhatsApp button), `src/components/booking-sheet.tsx` (Dialog bottom sheet shell: handle, title, X, scroll area, pinned footer).
- M4-T5b: sheet content. Files: `src/components/booking-widget.tsx` (`layout='sheet'`: day chips + More calendar, pinned total + CTA, round WhatsApp button), `src/components/added-to-cart-sheet.tsx` (item 16).
- M4-T6: related. Files: `src/components/product-related.tsx` (item 12, simple cards: photo, title, "From AED X"; NOT the full package card), `src/app/[locale]/[category]/[slug]/page.tsx`.
- M4-T7: copy. `messages/en.json`, `messages/ar.json`.
- M4-T8: reviews block (M only per board; only when review data exists, Q3, Q24). Files: `src/components/product-reviews.tsx`. If the owner has no review source, skip: the rating line renders only when `ratingCount > 0`, and the "Reviews" tab is omitted with it.

Acceptance (against the boards at 1440 and 390):

- 1440: gallery 1 large + 2 stacked with "Show all photos" opening a lightbox; facts strip of four; tabs (5 pills, D set) highlight on scroll and scroll to the section; sticky booking card with steps 1 to 3, extras row, totals, "Add to cart" and WhatsApp; related row of three simple cards with "See all six packages".
- 390: back link (no breadcrumb); gallery swipes; 2x2 facts; tab row scrolls inside its own container (M tab set incl. Reviews only when reviews exist); sticky bar "FROM AED X / Check availability / WhatsApp" always visible, does not overlap footer or cookie banner (Tester scrolls to bottom); the sheet has day chips + More, guests steppers, pinned total, "Add to cart"; after adding, the "Added to your cart" sheet shows product, option, date, pax, total, "Go to checkout", "Keep browsing safaris", WhatsApp; header cart count increments.
- Live quote in sheet equals desktop and `/v1/pricing/quote` (TC-07/08/09/11 totals unchanged: AED 672.00, 572.70, 899.00, 324.00 on the seeded Golden Hour product, API present); infant adds 0.
- Cancellation texts use the product's hours (24 vs 72), never hard-coded; "Save" (D) / heart (M) toggles and updates the header count.
- JSON-LD valid (`@type` Product); map iframe inside the accordion does not overflow at 320; no overflow; 44px targets; `/ar` mirrored; G1..G10.
  Tests: Playwright `e2e/product.spec.ts` (@api for quote totals); unit test `cancellation-label.test.ts`.
  Risk: sticky header + sticky tabs + sticky mobile bar on short screens; iOS 100vh (use `dvh`); a Dialog sheet inside a page with a sticky bar: the bar must hide while the sheet is open.

### M5 Cart

Boards (read at 1440 and 390 before every task; the boards win): `Cart.dc.html`, `CartMobile.dc.html`.
Route: `src/app/[locale]/cart/page.tsx`, `src/components/cart-checkout.tsx` (`CartView`).

Board sections, in order (D = desktop, M = mobile; corrected after a board audit):

1. Stepper: a full-width peach band directly under the header. D: four steps in a row (1 Cart, 2 Your details, 3 Payment, 4 Booked), circles with connector lines, current step has a terracotta filled circle and its label; the others are grey circles with grey labels. M: same band, but ONLY the current step shows its label; the other steps show their number only.
2. Title row: H1 "Your cart" on the start side, "2 trips · 5 seats" on the end side (counts from data).
3. Hold banner (peach, clock icon): "We are holding your seats until 18:42. That is 14 minutes left." See Q5 default below.
4. Cart line card, one per item. D: photo on the start side (about 170px wide); title and line total at the top end ("Evening Safari ... AED 507"); variant line; meta row with icons (date, pickup time, guests summary); grey breakdown box (adults x unit price, children x unit price, add-on x qty, each with its amount); bottom row: green tick "Free cancellation until 2:30 pm, Thu 8 Jan" on the start side, Edit (pencil) and Remove (bin) on the end side. M: small photo beside title and variant; meta icons wrap below; breakdown box full width; tick line; a divider; then Edit and Remove on the start side and the LINE TOTAL on the end side (the total moves to the bottom on mobile).
5. "Make it even better" upsells: three cards (photo, title, one line, price, "Add" button). D: three in a row. M: stacked full-width rows. See Q27 default below.
6. D only: "<- Keep browsing safaris" link below the upsells. Not on mobile.
7. Order summary card. D: sticky card in the end column (about 400px) starting level with the H1. M: the same card inline at the bottom of the page, NOT collapsible. Contents: title; "Promo code" with an input showing the applied code and a "Remove" button, and a green line "AED 50 off your first booking is applied." (applied state); lines Subtotal, "Promo <CODE>" (negative, green), "Hotel pickup, N trips: Free"; divider; "Total due" with "Includes 5% VAT, AED 145.10" beneath and the total in large type; D only: orange "Go to checkout ->" button and "You will be charged in AED. No booking fees."
8. Reassurance panel: Secure payment (lock), Free cancellation (shield), Help 24/7 (WhatsApp + number). D: separate bordered card under the summary. M: the same three rows, unframed, under the summary.
9. M only: sticky bottom bar, fixed: total ("AED 3,047") with "Includes VAT · free cancellation" under it on the start side, orange "Go to checkout" button on the end side (48px). The page gets bottom padding so the last block is not covered; it must not cover the footer or cookie banner.

Corrections made to the earlier plan text: the mobile summary does not collapse into an expandable bar; it is a full card at the bottom of the page PLUS a separate sticky bar with total and button. The mobile line card puts the total at the bottom. The stepper is a band under the header and mobile shows only the current label. The "Keep browsing" link and the "No booking fees" line are desktop only. The reassurance panel exists (earlier text omitted it). The promo board state shown is "applied"; the empty (input + Apply) and error states are not on the board.

Existing: `CartView` fetches the cart, promo apply/remove, remove item. Holds start at checkout, NOT in the cart (spec rule).

Defaults until the owner answers (coordinator-approved pattern; each switchable in one constant or flag):

- Q5 hold timer: show the banner with a countdown ONLY when a checkout hold exists (`expiresAt` present). Otherwise show the same banner style with reassurance copy without a countdown or claim ("Free cancellation on your trips. Nothing is charged until you pay."). Never invent a deadline.
- Q27 upsells (new): the board's cards (private photographer, front-row seats, "Upgrade to a private 4x4 + AED 441") are not in the catalog; "upgrade" is a variant change, not an add-on, and the cart API may not allow adding add-ons to an existing line. Default: render the section only for add-ons the product offers AND only if `PATCH /v1/cart/items/:id` supports add-ons (Developer verifies and reports); otherwise hide the whole section behind `NEXT_PUBLIC_CART_UPSELLS` (default off). Do not build the "Upgrade to a private 4x4" card.
- Q28 promo copy (new): board message "AED 50 off your first booking is applied." Default: neutral generated line "Code <CODE> applied: <amount> off." Unapplied state: input + "Apply" (>= 44px); invalid code: inline neutral message "Code not valid" (TC-12 text to update in M13).
- "Free cancellation until <date, time>": computed from the product's cancellation policy hours and the pickup slot time; if the policy is not free_until_hours, show the policy label instead. Never hard-code 24 h.
- Line thumbnail from the product photo (`photoSrc`); help number and WhatsApp from site settings.

Tasks (each <= 3 files; order T1, T2, T3, T4, T5):

- M5-T1: stepper + hold banner. Files: `src/components/checkout-steps.tsx` (new, shared by cart/checkout/confirmation; `current` prop; `aria-current="step"`; board band; M shows only the current label), `src/components/hold-timer.tsx` (new, takes optional `expiresAt`; `role=timer`; without it renders the reassurance copy variant; no per-second announcements).
- M5-T2: line card + summary. Files: `src/components/cart-line.tsx` (new; D and M arrangements of item 4), `src/components/order-summary.tsx` (new; promo applied, unapplied and error states; reused by checkout and confirmation; props decide whether the Go to checkout button shows).
- M5-T3: composition. Files: `src/components/cart-checkout.tsx` (CartView only; CheckoutForm untouched until M6), `src/app/[locale]/cart/page.tsx`. Includes the D sticky end column, M inline summary and sticky bottom bar (item 9), the reassurance panel (item 8; may be a small inline component in the same file) and the D-only "Keep browsing" link.
- M5-T4: upsells + empty state. Files: `src/components/cart-upsells.tsx` (per the Q27 default), `src/components/cart-empty.tsx` (not on the board: design from tokens, CTA to the safaris page).
- M5-T5: copy. `messages/en.json`, `messages/ar.json`.

Acceptance (against the boards at 1440 and 390):

- 1440: stepper band, title row with counts, banner, line cards with breakdown box and Edit/Remove, summary card sticky in the end column, reassurance card, "Keep browsing" link. 390: compact stepper (current label only), banner, line cards with total at the bottom, inline summary at the bottom, reassurance rows, fixed bottom bar with total and 48px "Go to checkout" that does not cover the last block, the footer or the cookie banner.
- Line totals and subtotal equal the `/v1/cart` response; money uses `Price` with decimals kept in the cart (no whole-amount trimming here); promo `NOPE` leaves the total unchanged and shows "Code not valid"; `WELCOME10` gives AED 24.90 off AED 249 (total AED 224.10, VAT included AED 10.67); remove updates count and header badge; Edit returns to the product; cart persists after reload (`sa_guest`); empty state works; `/ar` mirrored (steps order, arrows, minus signs, prices legible); G1..G10.
  Tests: Playwright `e2e/cart.spec.ts` (@api promo and totals; layout checks at 5 widths x 2 locales with a mocked or seeded cart when API is absent), unit tests for any pure helper (e.g. "free cancellation until" formatter).
  Risk: money display must use existing `Price`/currency; upsell prices from API only; sticky bar vs cookie banner and WhatsApp button overlap on 320.

### M6 Checkout

Boards (read at 1440 and 390 before every task; the boards win): `Checkout.dc.html`, `CheckoutMobile.dc.html`.
Route: `src/app/[locale]/checkout/page.tsx`, `CheckoutForm` in `cart-checkout.tsx` (reads `/v1/checkout/options`; posts contact, otherTravellers, pickup; redirects to Stripe or the dev/arrival flow).

Board sections, in order (D = desktop, M = mobile; corrected after a board audit):

1. Stepper band (shared `checkout-steps.tsx`, `current=2`): step 1 is DONE (dark filled circle with a check, connector line filled dark), step 2 is current (terracotta circle + label), 3 and 4 grey. M: only the current label shows.
2. H1 "Your details" + subline. D: "Takes about 2 minutes. You can change pickup details later." M: "Takes about 2 minutes."
3. Hold banner (same component as the cart; Q5 default: no countdown unless an `expiresAt` exists).
4. M ONLY: a collapsed "Show order summary" row with the total on the end side (expands to the summary).
5. Four numbered cards (dark numbered circle, title, grey subline):
   - 1 Contact details: Full name, Email (hint "We send your voucher here."), Phone with country code (flag + code select, then number; hint about the driver). D: name and email in two columns, phone below.
   - 2 Who is travelling: "The lead traveller shows ID at pickup."; First name, Last name; then traveller rows (initials avatar, name, "Adult" / "Child, age 7", Edit link); "+ Add a traveller" link.
   - 3 Pickup: "Pickup address or hotel" input (with a tick state when valid), hint line, a read-only list of the trips with date and time ("Evening Safari 9 Jan 2027 · 2:30 pm"), "Special requests (optional)" textarea.
   - 4 Payment: two radio cards. "Pay now by card" (selected: terracotta border and peach fill, brand badges on the end, one explanatory line); "Pay on the day" (no payment now, pay the driver). Then the terms checkbox: "I agree to the booking terms and the cancellation policy." with both words as links.
6. D: full-width orange button INSIDE the form: lock icon + "Continue to secure payment · AED 3,047", with the note "You will pay on a secure Stripe page, then come back here." underneath. M: no in-form button; instead a fixed bottom pay bar: total on the start side with "2 trips · VAT included" under it, orange "Pay securely" button (52px) on the end side.
7. D: end column: sticky "Your trips" card ("Edit cart" link, per trip: thumbnail, title, date and guests, line total; then Subtotal, promo line, Hotel pickup line, Total due with the VAT line), then the same reassurance card as the cart. M: reassurance rows appear after the last card; the summary lives in the collapsed row of item 4.

Corrections made to the earlier plan text: the board has a done/current stepper, a read-only per-trip list inside Pickup (not per-trip inputs), a lead-traveller first/last plus traveller rows with Edit, a collapsed summary row on mobile (the earlier text said the summary collapses; it is a separate row, and the bottom bar shows total + "Pay securely", not an in-form button), and the button label changes by provider (see defaults). The "decorative card logos" are brand marks on the board.

Defaults until the owner answers (switchable in one constant or flag):

- Q6 pay on the day: show the option ONLY when `/v1/checkout/options` allows it; copy must not state "30 days", "cash or card" or any condition until the owner answers (use "Pay when you are picked up. No payment now." only if the API allows). Hidden otherwise.
- Q13/Q26: omit "Your driver will message you here on the day" and "You can change pickup details later" (Q11).
- Q22: omit "Free pickup area. Same hotel for both trips." validation line (no pickup-zone check exists); keep a neutral hint "Your hotel or address in Dubai".
- Q29 (new) travellers: the API takes `contact` plus `otherTravellers` (first and last names, one per extra guest). Default: keep the existing per-guest name rows, styled as the board rows (initials avatar, type label from the cart pax: Adult / Child with age if known, an Edit that focuses the inputs); "Add a traveller" and saved travellers for signed-in users are OFF (they need account API, see M11). First and last name under "Who is travelling" is the LEAD traveller and defaults from the contact full name if empty (no contract change: the contact name stays the source).
- Button label by provider: stripe: "Continue to secure payment · total"; dev: "Reserve · total" (current behaviour); arrival: "Reserve · total". The Stripe note shows only for the stripe provider.
- Card brand marks: do not add logo assets; render neutral text chips ("Visa", "Mastercard", "Apple Pay", "Google Pay") only when the provider is stripe. Replace with logos only if the owner supplies licensed assets.
- Money: never touch the amount; the server recomputes. Prices in the summary keep two decimals (same rule as the cart).

Tasks (each <= 3 files; order T1, T2, T3, T4, T5, T6):

- M6-T1: field kit. Files: `src/components/ui/field.tsx` (label, hint, error, 48px input with 16px font, select, textarea, checkbox, radio card), `src/components/ui/phone-field.tsx` (country select + number; small static list; keeps E.164 as today).
- M6-T2: sections 1 to 3. Files: `src/components/checkout-sections.tsx` (`ContactSection`, `TravellersSection`, `PickupSection`; presentational), `src/components/cart-checkout.tsx` (wire only).
- M6-T3: payment section. Files: `src/components/checkout-payment.tsx` (radio cards per provider and options, terms checkbox linking `/legal/terms` and `/legal/cancellation`), `src/components/cart-checkout.tsx`.
- M6-T4: layout + summary + pay bar. Files: `src/app/[locale]/checkout/page.tsx`, `src/components/order-summary.tsx` (add the "Your trips" variant: no promo input, read-only promo line, no checkout button), `src/components/checkout-pay-bar.tsx` (M fixed bar; D in-form button + note stay in `cart-checkout.tsx`, so T4 may touch `cart-checkout.tsx` instead of the page only if needed: keep to 3 files, split if not).
- M6-T5: validation. Files: `src/lib/checkout-schema.ts`, `src/lib/checkout-schema.test.ts`, `src/components/cart-checkout.tsx` (error summary with focus management). Do not change the server contract.
- M6-T6: copy. `messages/en.json`, `messages/ar.json`.

Acceptance (against the boards at 1440 and 390):

- Stepper at step 2 with step 1 done; all fields have labels; inputs >= 48px high with 16px font; logical tab order; errors in an `aria-live` region and focus moves to the first invalid field; country select works; phone submits E.164 as today; guest checkout with the dev adapter completes and lands on confirmation with the reference (TC-13 unchanged); pay-on-the-day option visible only when the API says so; Stripe redirects when keys exist; a released hold shows "seats released" with a link to the cart.
- 1440: card order and content as items 5 to 7; sticky "Your trips" card; in-form button with the provider label. 390: collapsed "Show order summary" row opens the summary; fixed pay bar (total, "2 trips · VAT included", 52px "Pay securely") never covers the focused input, the footer or the cookie banner; no in-form button.
- `/ar` mirrored (steps, arrows, phone field stays LTR, prices legible); G1..G10.
  Tests: `checkout-schema.test.ts`; Playwright `e2e/checkout.spec.ts` (guest dev-adapter checkout is @api; validation errors and layout at 5 widths x 2 locales without the API using a mocked cart).
  Risks: Stripe: keep whatever `CheckoutForm` does today (hosted redirect), restyle only, never collect card data on our page; sticky pay bar vs on-screen keyboard (use `dvh`, scroll-padding).

### M7 Confirmation / order

Boards (read at 1440 and 390 before every task; the boards win): `Confirmation.dc.html`, `ConfirmationMobile.dc.html`.
Route: `src/app/[locale]/orders/[reference]/page.tsx` + `OrderView` in `account-panels.tsx` (lines ~261-334).

Board sections, in order (D = desktop, M = mobile; corrected after a board audit):

1. Stepper band (`checkout-steps.tsx`, `current=4`): steps 1 to 3 DONE (dark check circles, filled connectors), step 4 current (terracotta number + "Booked"). M: only "Booked" label shows.
2. Hero on an ivory band: green round tick icon on the start side; H1 "You are booked, {first name}." and under it "Payment received. We sent the voucher to {email}." (email in bold). M: the tick sits above or beside the H1 as on the board; same text.
3. D: two columns. Start column (wide): (a) reference card: QR on the start side, then "BOOKING REFERENCE", the reference in large type ("SA-48217"), the line "Show this QR code to your driver at pickup. It works offline, so no need for a printout.", then three buttons in a row: orange "Download voucher", grey "Add to calendar", grey "Share with your group". M: same card stacked; shorter line "Show this at pickup. It works offline too."; the three buttons stacked full width.
4. "Your trips" card. D: title and, on the end side, "Pickup from <address>" (single hotel); each trip is a row: photo, title + guests ("2 adults, 1 child"), "Date" label + value, "Pickup" label + "time, hotel", green "Confirmed" pill at the end. M: no "Pickup from" line; each trip stacks: title, "Confirmed" pill, then Date / Pickup / Guests as label-value pairs.
5. D: end column: (a) "What happens next" card with three icon rows: Check your email, Your driver messages you, Bring the basics; (b) "Payment" card: Trips amount, Promo line (negative, green), divider, "Paid" total (large), Card ("Visa •••• 4242"), "VAT included" amount, "Download tax invoice" link; (c) dark "Need to change something?" card with the sentence, a green "WhatsApp us" button and a grey "Manage booking" button. M: the same three cards stacked in this order after the trips: What happens next, Payment, Need to change something.
6. D ONLY: "WHILE YOU ARE IN DUBAI" kicker, H2 "Guests who booked these also loved", "See all safaris ->" link, three full package cards (the M3 `package-card`). The mobile board has NO cross-sell section: hide it below `md`.

Corrections made to the earlier plan text: the earlier text said "5-step confirmation" (a typo; the board's stepper has 4 steps with 1 to 3 done), omitted the end-column order, and did not say the cross-sell is desktop only or that the mobile trip card has a different arrangement.

Defaults until the owner answers (switchable in one constant or flag):

- "Payment received": only when the order is actually paid (stripe or dev adapter paid). For pay on arrival or unpaid orders use "Your booking is confirmed. Pay when you are picked up." (no extra conditions, Q6). Never show "Paid" or a card line for an unpaid order.
- Card line ("Visa •••• 4242"): only if the order payload returns brand and last4; otherwise omit the row. Never fake it.
- "Download tax invoice" (Q7): hidden until the API exists; do not show a disabled link.
- "Your driver messages you ..." (Q13/Q26): omit that row; the next-steps card shows the remaining rows. "Bring the basics": use the product's `whatToBring` (first items) when available; otherwise omit the row. "Check your email": show only if the voucher email is really sent for this order (Developer verifies in the API and reports); otherwise reword to "Your voucher is ready to download."
- "Need to change something?" (Q11): text "Cancel for free until <date, time>, or message us any time." from the product policy (never "change the date"); buttons: WhatsApp us (site-settings link) and "Manage booking" linking to the existing find-booking / order lookup route.
- Cross-sell title: neutral "More safaris you might like" (the board's "Guests who booked these also loved" is an unverified claim). Show products from the catalog that are not in the order, in catalog order, up to 3.
- QR: from the existing voucher code endpoint or the order data; do not add a client QR dependency without Tech Lead approval.
- Share: Web Share API with a copy-link fallback. Copy-reference button >= 44px.
- Pickup address shown only if the order stores it.

Tasks (each <= 3 files; order T1 to T5):

- M7-T1: extract `OrderView`. Files: `src/components/order-view.tsx` (new, moved code), `src/components/account-panels.tsx` (remove it; re-export to keep imports working).
- M7-T2: hero + reference card. Files: `src/components/order-confirmation-hero.tsx` (new: tick, H1, email line, reference card with QR, copy button, the three action buttons laid out as items 2 and 3), `src/components/order-view.tsx` (compose).
- M7-T3: trips + side cards. Files: `src/components/order-trips.tsx` (items 4, D and M arrangements), `src/components/order-side-cards.tsx` (new: What happens next, Payment, Need to change; item 5).
- M7-T4: actions. Files: `src/lib/ics.ts`, `src/lib/ics.test.ts` (valid VCALENDAR, `Asia/Dubai`, escaping, one event per trip), `src/components/order-actions.tsx` (voucher download, add to calendar, share).
- M7-T5: cross-sell + copy. Files: `src/components/order-cross-sell.tsx` (D only), `messages/en.json`, `messages/ar.json`.

Acceptance (against the boards at 1440 and 390):

- After a dev-adapter checkout: stepper step 4 with 1 to 3 done; H1 with the first name; reference in `SA-` format matching the order; trips match the order (also test a 2-item cart); QR present and non-empty; voucher link returns 200 `application/pdf`; `.ics` downloads and parses; copy reference works; share falls back on desktop; refresh keeps content (lookup by reference + email as today); a wrong email shows a friendly error, never a stack trace.
- 1440: layout as items 3 to 6 with the two-column arrangement and the dark "Need to change" card; the cross-sell shows 3 cards. 390: single column in the order given; no cross-sell; actions stacked.
- No claim appears that the defaults above forbid; unpaid orders never show "Paid" or card data.
- `/ar` mirrored; reference, times, last4 and email in LTR spans; G1..G10.
  Tests: `ics.test.ts`; Playwright `e2e/confirmation.spec.ts` (@api for the real order; layout and states at 5 widths x 2 locales with a mocked order).
  Risk: the order model supports multiple items; payment brand and last4 may not be in the payload; the voucher email may not be sent in the dev adapter.

### M8 Contact + Find booking

Boards (read at 1440 and 390 before every task; the boards win): `Contact.dc.html`, `ContactMobile.dc.html`, `FindBooking.dc.html`, `FindBookingMobile.dc.html`.
Routes: `src/app/[locale]/contact/page.tsx` (uses `MessageForm`), `src/app/[locale]/find-booking/page.tsx` (`FindBookingForm` in `account-panels.tsx`).

CONTACT board sections, in order (D = desktop, M = mobile; corrected after a board audit):

1. Peach hero band: breadcrumb "Home / Contact", kicker "WE ARE HERE 24/7", H1, lead. D: H1 "Talk to a real person, any time of day." (two lines) and a three-line lead; on the end side a "USUAL REPLY TIME" card with three rows (coloured dot, channel, time: WhatsApp 5 min, Phone Right away, Email 2 hours). M: shorter H1 "Talk to a real person, any time." and shorter lead; NO reply-time card.
2. D: a row of four contact cards (icon tile, title, value, one grey line, a full-width button): WhatsApp (green "Chat on WhatsApp"), Call us ("Call now"), Email ("Write an email"), Visit us ("Get directions"). M: a large green "Chat on WhatsApp" button with "Usually replies in 5 minutes" under it, then three compact rows: Call us, Email, Visit us (value only).
3. "Send us a message" card (heading, reply-time line), topic pills ("What is it about?": New booking, Change or cancel, Group or company trip, Something else; one active, dark), then fields: Full name, Email, Phone or WhatsApp, Safari date (if booked), Message (textarea), checkbox "Reply to me on WhatsApp instead", orange "Send message ->" button. D: two columns for the field pairs. M: single column.
4. Side column (D, to the end of the form) / stacked after the form (M): (a) office card: a stylised map block with a pin, "Safe Adventures office", the address line, "Directions" button; (b) dark "Already booked?" card with the sentence and an orange "Find my booking" button (links to find-booking); (c) "Free pickup from" card with area chips (Dubai Marina, JBR, Palm Jumeirah, Downtown, Business Bay, Al Barsha, Deira, Sharjah (+AED 50)). M order after the form: Already booked, office card, free pickup, quick answers.
5. "QUICK ANSWERS / Before you write" with a short lead and an "All questions ->" link (D only) and a 3-item accordion (first open). M: heading then the accordion, no "All questions" button.

FIND BOOKING board sections:

1. D: two columns on an ivory page. Start: breadcrumb, kicker "NO ACCOUNT NEEDED", H1 "Find your booking", lead, "What you can do" with five icon rows (Change the date, Change pickup, Add or remove guests, Get your voucher, Cancel). End: a white form card (Booking reference with hint "Starts with SA-. It is in your confirmation email and on your voucher.", "Email used for the booking", orange "Find booking" with search icon, "Have an account? Log in to see all your bookings."), under it a grey "Lost your reference?" card with a green "Ask on WhatsApp" button.
2. M: single column in this order: kicker, H1, short lead ("Use the reference and email from your confirmation."), form card, then "What you can do" list, then the "Lost your reference?" card. The mobile list is below the form (desktop has it beside).

Corrections made to the earlier plan text: Contact has a hero reply-time card (D only), topic pills, extra fields (phone, safari date, reply on WhatsApp), an office/map card, an "Already booked?" card, a "Free pickup from" card and a quick-answers accordion; the mobile order and the large WhatsApp button differ from desktop; Find booking has a "Lost your reference?" card, and the "What you can do" list moves below the form on mobile.

Defaults until the owner answers (switchable in one constant or flag):

- Q8 contact values: phone, WhatsApp, email, address and hours come from `site-settings` / `lib/placeholders.ts` bracket tokens; reply-time chips ("5 min", "Right away", "2 hours"), "Usually replies in 5 minutes" and the opening-hours lines are claims: render them only if the settings/constant provides them; otherwise hide the reply-time card and the line. No invented hours.
- Map: no embedded map or map image. The office card shows the address (from settings) and a "Directions" link built from it; if no address is configured the card is hidden. No `[OFFICE ADDRESS]` token is shown to customers without the `data-placeholder` marker.
- "Free pickup from" chips and the "Sharjah (+AED 50)" surcharge (Q30, new): hide the whole card until the owner confirms the pickup areas and any surcharge.
- Quick answers: reuse the home FAQ source (first 3 items), not invented copy.
- Find booking "What you can do" (Q11, Q7): show only what the site supports today: "Get your voucher" (without "tax invoice") and "Cancel" if the order page offers cancellation (Developer verifies and reports); "Change the date", "Change pickup" and "Add or remove guests" are replaced by one row "Change something? Message us on WhatsApp." until Q11 is answered.
- Contact message contract: keep `POST /v1/contact` and its DTO. Developer checks the DTO. Fields the API does not accept (topic, phone, safari date, WhatsApp-reply flag) are folded into the message body as short labelled lines (e.g. "Topic: Change or cancel / Phone: ... / Safari date: ... / Reply on WhatsApp: yes"). No API change.
- Honeypot and rate-limit behaviour stay as today.

Tasks (each <= 3 files; order T1, T2, T3, T4, T5):

- M8-T1: hero + contact cards. Files: `src/components/contact-cards.tsx` (new: reply-time card, four D cards / M large WhatsApp button + compact rows; values from site settings), `src/app/[locale]/contact/page.tsx`.
- M8-T2: message form. Files: `src/components/message-form.tsx` (topic pills, new fields, WhatsApp-reply checkbox, labelled-lines folding, success/error, double-submit guard; use `ui/field`), `src/lib/contact-message.ts` + `src/lib/contact-message.test.ts` (pure builder of the folded message body; 2 files, so message-form.tsx is task T2a and the helper T2b done first).
- M8-T3: side cards + FAQ. Files: `src/components/contact-aside.tsx` (office card, Already booked, free-pickup card per the defaults), `src/components/contact-faq.tsx` (quick answers, Radix Accordion, >= 44px triggers).
- M8-T4: find booking. Files: `src/components/account-panels.tsx` (`FindBookingForm` restyle: reference auto-uppercase with `SA-` hint, inline errors, search icon), `src/app/[locale]/find-booking/page.tsx` (two-column D, M order as above, Lost-your-reference card), `src/components/find-booking-help.tsx` (new: "What you can do" list per the defaults).
- M8-T5: copy. `messages/en.json`, `messages/ar.json`.

Acceptance (against the boards at 1440 and 390):

- Contact 1440: peach hero with the reply-time card (only if configured), four cards, form + side column, quick answers. 390: hero, large WhatsApp button, compact rows, form, then Already booked, office, quick answers in that order; no reply-time card.
- WhatsApp/phone/email links are `wa.me`, `tel:`, `mailto:` and >= 44px; phone numbers LTR in `/ar`; topic pills are a radio group (keyboard); the form validates (email, required), submits (API up: success; API down: friendly error, no crash), prevents double submit, keeps the honeypot; the folded message body contains the extra fields.
- Find booking 1440: two columns; 390: form first, list below; the reference auto-uppercases; success navigates to the order page; not found shows a friendly message; the list shows only supported actions; `/ar` mirrored; G1..G10.
  Tests: `contact-message.test.ts`; Playwright `e2e/contact.spec.ts`, `e2e/find-booking.spec.ts` (@api for the real lookup; layout at 5 widths x 2 locales without the API).

### M9 Why us + Legal, Privacy, Terms

Boards (read at 1440 and 390 before every task; the boards win): `WhyUs.dc.html`, `WhyUsMobile.dc.html`, `Legal.dc.html`, `LegalMobile.dc.html`, `Privacy.dc.html`, `PrivacyMobile.dc.html`, `Terms.dc.html`, `TermsMobile.dc.html`.
Routes: `why-us/[topic]` (today: safety, culture, nature, innovation, partners; board tabs: Safety, Culture, Nature, How we book, Travel agents), `legal/[slug]` (today: terms, privacy, cookies, cancellation, guidelines; board nav: Terms of use, Privacy, Cookies, Cancellation and refunds, What to wear and bring).

WHY US board (only the SAFETY topic is designed; D = desktop, M = mobile):

1. Peach hero band: breadcrumb "Home / Why us / Safety", the tab pills (Safety dark/active, Culture, Nature, How we book, Travel agents; M: one horizontally scrollable row), then two columns: kicker "WHY SAFE ADVENTURES · SAFETY", H1 "Safety first, on every single trip.", lead, two buttons (orange "Book a safari ->", green "Ask us anything"); on the end side a big photo with a white badge card "Licensed by Dubai Tourism / DTCM licence no. ...". M: single column, shorter lead, badge "Licensed by Dubai Tourism (DTCM)" under the buttons.
2. Stats strip card, four stats: "12 years in the Dubai desert", "180,000+ guests since 2014", "4.9 star from 1,284 Google reviews", "24/7 live support on WhatsApp". M: 2x2.
3. "WHAT WE DO / Six rules on every trip": six cards (icon, title, sentence): named trip lead, first aid in every car, cars checked every day, drivers with 5+ years, we watch the weather, every car on GPS. D: 3 columns. M: one column.
4. "YOUR EVENING, STEP BY STEP / What happens, and when": a five-step timeline with times (3:15 pm Hotel pickup, 4:00 pm Safety briefing, 4:20 pm Dune drive, 6:00 pm Camp and dinner, 9:30 pm Back at your hotel).
5. "GOOD TO KNOW / The dune drive is not for everyone": callout with a lead and a four-item list (pregnant guests, back or neck problems, recent surgery or heart conditions, children under 3 on the dune drive).
6. Social proof row: a testimonial card (stars, quote, initials, name, trip, month, source) and a trust list (DTCM licence, Insured, Tripadvisor, Google rating).
7. "More about how we work": four topic cards (Nature, Culture, How we book, Travel agents) each with a sentence and "Read more".
8. The other topics (Culture, Nature, How we book, Travel agents) are NOT designed on the boards: they reuse the SAME shell (hero band, tabs, topic cards) with the existing topic text, in the structure: hero + one prose section; no invented stats or rules.

LEGAL / PRIVACY / TERMS boards (one shared layout; the three boards differ only in content):

1. Peach hero band: breadcrumb "Home / Legal / <page>", H1 (e.g. "Cancellation and refunds"), "Last updated <date> · N min read".
2. D: THREE columns. Start: sticky "LEGAL" nav (five links, active = dark pill with chevron) and a "Need help? We answer 24/7 on WhatsApp" card with a green phone/WhatsApp button. Centre: "In short" peach callout with three bullets, then numbered sections ("1. Free cancellation" ...), the cancellation page has a table. End: sticky "ON THIS PAGE" list of the section links. M: legal nav is a horizontal list at the top; the "In short" callout; then a "Jump to a section" collapsible list; then the sections; no help card on the board.
3. Privacy and Terms use the same shell with their own section lists (Terms: Who we are, Booking and prices, Paying, Changes and cancellation, Health and safety, Pickup and timings, ...; Privacy: What we keep, Who we share it with, Where it is stored, Your rights, Offers and newsletters, Children, Who is responsible).

Corrections made to the earlier plan text: Legal is a three-column layout (nav + content + "On this page"), the "In short" callout, "Last updated" and "min read" lines and a data table exist; on mobile the TOC is a "Jump to a section" list after the callout and the sibling nav is at the top. Why us: only Safety is designed; the earlier text implied every tab had its own board content. The tab set on the board is Safety, Culture, Nature, How we book, Travel agents.

Defaults until the owner answers (switchable in one constant or flag; coordinator may change them):

- Q9/Q31 LEGAL BODY TEXT (new, blocking T2): the board bodies contain binding commitments that are business and legal decisions (refund periods "5 to 10 business days", "30 minutes", 50% partial refunds, "Tabby", "15-minute hold", "cash refunds in 7 days", etc.). Default: the Developer builds the layout and the TOC with the EXISTING message bodies (`legal.*Body`) as the content (single "In short"-less section), NOT the board text. Board legal text is added only after the coordinator/owner explicitly approves it (then it is a content-only swap in `src/content/pages/legal.ts`). Show "Last updated" from one constant, and a neutral "<page> text is being finalised" note is NOT shown to customers.
- Why us Safety copy (Q32, new; FINAL coordinator ruling): the six rules, the evening timeline and the "not for everyone" list are factual operational/safety claims customers rely on. They render from ONE content constant `WHY_US_SAFETY_CLAIMS` in `src/content/pages/why-us.ts`, each claim element marked `data-placeholder`, and are listed in "Verify before release" (section 9b). Figures, licence number, ratings, guest counts, the insurance claim, the Tripadvisor claim and the testimonial (Sophie M.) are NOT shipped: stats use the M2 placeholder method (bracket tokens with `data-placeholder`, Q3/Q25), the licence badge uses `[DTCM NO.]` (Q9), the trust list shows only verified items, and the testimonial block is hidden (Q3/Q24).
- Hero image: use a repo photo through `photoSrc` (board image is a blob); no `/_blob/` URLs.
- "Ask us anything" uses the site-settings WhatsApp link; "Need help?" card shows the site-settings number (LTR), hidden if unset.
- Old slugs `innovation` and `partners` keep working (redirect to `how-we-book` and to `/trade`); `how-we-book` is a real topic using the existing `innovation` text. "Travel agents" tab links to `/trade`.

Technical decision (unchanged): long-form pages are typed content objects in `src/content/pages/<name>.ts` (`{ id, title: {en,ar}, sections: [...] }`) rendered by a shared `LongFormPage` component, so no hundreds of message keys and the admin text-overrides stay unaffected.

Tasks (each <= 3 files; order T1, T3a, T3b, T2, T4, T5):

- M9-T1: long-form layout. Files: `src/components/long-form.tsx` (three-column D / M arrangement above: sticky legal nav + help card, "In short" callout, sections with anchors, sticky "On this page" with scrollspy, M "Jump to a section"), `src/lib/long-form.ts` (types, `readMinutes()`), `src/lib/long-form.test.ts`.
- M9-T3a: why-us shell. Files: `src/app/[locale]/why-us/[topic]/page.tsx`, `src/components/why-us-shell.tsx` (hero band + tabs + topic cards + final links), `src/content/pages/why-us.ts` (content for all five topics; Safety fully structured).
- M9-T3b: why-us Safety sections. Files: `src/components/why-us-safety.tsx` (stats strip with placeholders, six-rules grid, timeline, callout, trust list), `src/components/why-us-shell.tsx` (compose).
- M9-T2: legal content + route (after the coordinator's Q9/Q31 answer or with the default). Files: `src/content/pages/legal.ts`, `src/app/[locale]/legal/[slug]/page.tsx`.
- M9-T4: copy for chrome (nav labels, tab names, "In short", "Last updated", "min read", "Jump to a section", "On this page"). `messages/en.json`, `messages/ar.json`.
- M9-T5: redirects and metadata. Files: `src/app/[locale]/why-us/page.tsx` (redirect to `/why-us/safety`), `src/app/sitemap.ts` (add pages), plus redirects for old slugs via the topic page.

Acceptance (against the boards at 1440 and 390):

- Each why-us tab and each legal slug renders at 390 and 1440; Safety matches sections 1 to 7 with the defaults; the tab pills navigate; TOC links scroll to headings and highlight; mobile shows "Jump to a section"; legal nav marks the current page; old slugs do not 404; an unknown slug shows the styled 404.
- No invented numbers: figures, licence number, ratings, review counts and the testimonial are placeholders or hidden (Tester greps the DOM for digit sequences in licence context and for "1,284", "180,000", "1029384", "Sophie").
- Text measure <= 75ch; the table (if any) scrolls inside its own container; photos via `photoSrc`; no `/_blob/`.
- `/ar` renders RTL with Arabic headings (Arabic legal or why-us text marked "translation pending" where the owner has none, Q12); metadata titles set; G1..G10.
  Tests: `long-form.test.ts`; Playwright `e2e/static-pages.spec.ts` (all slugs x locales x widths).

### M10 Auth

Boards (read at 1440 and 390 before every task; the boards win): `Login.dc.html` (1440), `AuthForms.dc.html` (1440: create account, forgot password with link-sent state, reset password; "same page layout as Log in, only the right side changes"), `AuthMobile.dc.html` (390: Log in, Log in wrong password, Create account, Forgot link sent, New password).
Routes: `/login`, `/register`, `/forgot`, `/reset` (`AuthForm` in `account-panels.tsx` lines ~16-130). `TradeLogin*` boards belong to M12, not here.

Board sections (D = desktop, M = mobile; corrected after a board audit):

1. Shared page shell (all four routes). D: ONE large rounded card (about 1320px wide, radius ~40) on a white page, split in two halves. Start half: dark ink panel with a photo overlay (photo via `photoSrc`), kicker "WELCOME BACK", headline "Your next desert evening is a tap away.", then three benefit rows with icon tiles: "All your bookings in one place", "A wishlist that follows you", "Saved travellers for faster checkout". End half: the form. The create-account, forgot and reset routes use the SAME shell and panel; only the form half changes. M: NO dark panel and no card chrome; the form sits directly on the page below the header.
2. Log in form: H1 "Log in"; subline "Booked as a guest? You do not need an account to manage it." (M: "...You do not need an account."); Email; Password with a "Show" toggle inside the field; row with checkbox "Keep me logged in" (start) and "Forgot password?" link (end); orange full-width "Log in"; an "or" divider; grey full-width "Find a booking without an account" button (search icon, links to find-booking); "New here? Create an account". There is NO Google/Apple button on the board (earlier plan text had one).
3. Wrong password state (M board): an inline error block above the fields: "Those details were not recognised. Check your email and password, or reset it." Generic; never says which field is wrong.
4. Create account form: H1 "Create an account"; subline "Takes 30 seconds. Your guest bookings are added to it."; First name and Last name side by side; Email; Password with Show; a 4-segment strength bar plus a line ("Good password. 12 characters with letters and numbers."); checkbox "Send me offers and new trips, about twice a month. You can stop any time."; orange "Create account"; "By creating an account you agree to our terms and privacy policy." (links); "Already have an account? Log in".
5. Forgot password: H1 "Reset your password"; subline "We will email you a link."; Email field; submit; after submit the "link sent" state: green notice "If that email is registered, a reset link is on its way. It works for 1 hour.", the email field stays, a grey "Send the link again" button, "Not in your inbox? Check spam, or ask us on WhatsApp.", and "Back to log in".
6. Reset password (from the email link): H1 "Choose a new password"; "For <email>"; New password with Show; "Type it again" with Show; a live checklist ("At least 8 characters", "A letter and a number", "Both passwords match", each ticked green when met); orange "Update password".

Corrections made to the earlier plan text: the board has no Google sign-in (Q10 is moot for the redesign); the left panel is a dark ink panel with benefits, not just a photo; the whole thing is a single rounded card on desktop; mobile has no panel; the board adds "Keep me logged in", "Find a booking without an account", a password strength bar, a live reset checklist and a "link sent" state with "Send the link again"; register uses first and last name fields.

Existing/API facts (verified): `RegisterDto` takes a single `name` (2 to 80 chars), `email`, `password` (min 8). No marketing-consent field, no remember-me option, and the reset token lifetime is set in `auth.service.ts` (Developer reads it and reports the real value).

Defaults until the owner answers (switchable in one constant or flag):

- First name / Last name fields: the UI joins them with a space into `name` (trim; both required; the joined name must fit 2 to 80). No API change.
- Benefit rows: "All your bookings in one place" and "A wishlist that follows you" stay (both exist in the account). "Saved travellers for faster checkout" is OMITTED (Q29: saved travellers are off).
- "Keep me logged in": show the checkbox ONLY if the API/cookie layer supports a longer session (Developer verifies and reports). Default if not: omit the checkbox; never fake it.
- Marketing opt-in checkbox (Q33, new): there is no API field. Default: hide it. Do not collect consent that is not stored.
- "Your guest bookings are added to it" (Q34, new): show only if the API links guest orders by email at register/login (Developer verifies and reports); otherwise use the shorter "Takes 30 seconds."
- "It works for 1 hour": use the real token lifetime from `auth.service.ts` formatted from a constant; if it differs, show the real value; if unreadable, omit the sentence.
- Reset "For <email>": show only if the reset endpoint/token flow exposes the email; otherwise omit the line.
- "Send the link again" re-calls the forgot endpoint with a 30-second client-side cooldown; the generic success copy never reveals whether the email exists.
- Strength bar: pure client function (length, letter+number, length >= 12), unit tested; it never blocks submit beyond the server rule (>= 8 chars) plus the checklist rules on reset.
- Terms/privacy links go to `/legal/terms` and `/legal/privacy`.

Tasks (each <= 3 files; order T1, T2, T3, T4, T5):

- M10-T1: extract + pure logic. Files: `src/components/auth-form.tsx` (moved from `account-panels.tsx`, same logic and API calls), `src/components/account-panels.tsx` (remove, re-export), `src/lib/password-strength.ts` (+ `src/lib/password-strength.test.ts` would be a 4th file: do the helper and its test as T1b first, 2 files).
- M10-T2: shell. Files: `src/components/auth-shell.tsx` (D card with dark panel, photo, kicker, headline, benefits; M plain), `src/app/[locale]/login/page.tsx`.
- M10-T3: other routes. Files: `src/app/[locale]/register/page.tsx`, `src/app/[locale]/forgot/page.tsx`, `src/app/[locale]/reset/page.tsx`.
- M10-T4: forms restyle. Files: `src/components/auth-form.tsx` (login, register, forgot with link-sent state, reset with checklist; `ui/field`, 44px Show toggle, `autocomplete` attributes, inline error block, first/last name join), plus the helper above. Split into T4a (login + forgot) and T4b (register + reset) if the diff is large.
- M10-T5: copy. `messages/en.json`, `messages/ar.json`.

Acceptance (against the boards at 1440 and 390):

- 1440: single rounded card with the dark panel (photo, kicker, headline, two benefit rows) and the form half for each of login, register, forgot (both states), reset. 390: no panel, form directly on the page, same field order, wrong-password block visible.
- Login success (seeded admin or registered user) sets cookies and redirects to `/account` (a `next` param is not supported today; adding it needs open-redirect validation and is an optional M13 task); wrong password shows the generic block without naming a field; Show/Hide toggles (>= 44px) and keeps the caret; `autocomplete=email|current-password|new-password`; inputs >= 48px at 16px font; Enter submits; double submit blocked.
- Register joins first and last name into `name`; weak password blocked by the server rule with a clear message; the strength bar matches the helper tests.
- Forgot always shows the generic success; "Send the link again" has a cooldown; reset with an invalid or expired token shows an error with a link to request a new one; the live checklist updates; passwords must match.
- No Google/Apple button; no marketing checkbox; no "Saved travellers" row; the "Keep me logged in" box only if supported.
- `/ar` mirrored (card halves swap sides; email and password inputs stay `dir=ltr`; the Show toggle sits on the start/end edge correctly); G1..G10.
  Tests: `password-strength.test.ts`; Playwright `e2e/auth.spec.ts` (@api: register, login, wrong password, forgot, invalid reset token; layout and states at 5 widths x 2 locales without the API using mocked responses).

### M11 Account + Wishlist

Boards (read at 1440 and 390 before every task; the boards win): `Account.dc.html`, `AccountMobile.dc.html`, `Wishlist.dc.html`, `WishlistMobile.dc.html`.
Routes: `/account`, `/wishlist` (`AccountView`, `WishlistView` in `account-panels.tsx`).

Board sections, in order (D = desktop, M = mobile; corrected after a board audit):

ACCOUNT
1. D: two columns. Start: sticky sidebar: avatar with initials, name, "Member since <year>"; nav list with counts (Bookings 3 [active, dark pill], Wishlist 3, Saved travellers 3, Profile and settings), "Log out"; then a "Need help with a booking? We answer 24/7 on WhatsApp." card with a green "WhatsApp us" button. M: the sidebar becomes a header (avatar, name, EMAIL under it) followed by a horizontally scrollable tab row of the same four nav items with counts; the help card moves to the bottom of the page.
2. Main header: kicker "YOUR ACCOUNT"; H1 "Hi Sophie, 23 days to go." (first name; days to the next upcoming trip; D: "Find a guest booking" grey button on the end side). M: "23 days to go" as a smaller line.
3. Pills "Upcoming · 2" (active, dark) and "Past · 2".
4. Upcoming trip card, one per order: photo with a dark "In 23 days" badge; title; "Booking SA-48217 · AED 507 paid"; green "Confirmed" pill at the end; meta row with icons: date, pickup time, pickup hotel, guests ("2 adults, 1 child"); green tick line "Free cancellation until 2:30 pm, Thu 8 Jan"; buttons: orange "Voucher", grey "Change date", outline "Cancel" (M label: "Cancel booking"). D: photo on the start side, content beside it. M: photo smaller, content stacked below the title, buttons in a row.
5. "Past trips" card (D: heading + "Download all receipts" link on the end side): rows with a small thumbnail, title, "date · guests · reference", a status pill ("Completed" grey, "Cancelled · refunded" red), and on the end: for completed, five stars + "Write a review"; for cancelled, "Book again".

WISHLIST
6. Same sidebar (D) / header + tab row (M) when logged in. Main: kicker "SAVED FOR LATER", H1 "Your wishlist", sub "3 experiences. We tell you when seats run low." (M: "3 saved · we tell you when seats run low"), "Share list" button, D: a date/guests button ("Fri, 9 Jan · 3 guests"), then a grid of the M3 package cards (heart = remove; D three columns, M one), each with ONE extra line under the card: "Seats left for Fri, 9 Jan" / "Price for your dates: AED 399" / "Only 4 buggies left on Sat, 10 Jan".
7. Bottom note: "Not logged in? Your list still works. Saved safaris stay on this device. Log in and they follow you to your phone." with a "See all safaris" button (D).

Corrections made to the earlier plan text: the mobile header shows the email and a scrollable tab row instead of just "a top tab bar"; mobile uses "Cancel booking" and puts the help card last; the sidebar is shown on the wishlist page too; the wishlist cards carry availability/price-for-dates lines; past rows have stars + "Write a review" or "Book again"; there is a bottom "Not logged in?" note. The Saved travellers and Profile and settings views are not drawn on the boards (only their nav items and counts).

Existing/API facts (verified): `GET/POST /v1/me/wishlist`, `POST /v1/me/travellers`, `DELETE /v1/me/travellers/:id`, `GET /v1/me`, `GET /v1/me/orders`, `PATCH /v1/me`, and `POST orders/:id/cancel` (booking controller) exist. No review API, no change-date endpoint, no receipts-bundle endpoint, no per-date availability on wishlist items.

Defaults until the owner answers (switchable in one constant or flag):

- "Change date" (Q11): a grey button that opens a WhatsApp deep link (site-settings number) prefilled with the booking reference and the current date; no change-date flow.
- "Cancel": opens a confirm dialog that shows the refund from the existing cancellation rules (the shared `cancellation` helper) and then calls the existing cancel endpoint; failures show a friendly message. If the order is outside the free window the dialog shows the partial/none outcome honestly and asks for explicit confirmation.
- "Write a review" and the stars (Q3/Q24): omitted. Past rows keep title, date, guests, reference, status pill and "Book again" (link to the product).
- "Download all receipts" (Q7): hidden. "Voucher" downloads the existing voucher PDF.
- "We tell you when seats run low" (Q13): omitted from the wishlist sub line ("3 experiences" only).
- Wishlist extra lines ("Seats left", "Price for your dates", "Only 4 buggies left"): omitted; they need per-date availability the API lacks and are scarcity claims. The date/guests button on desktop is omitted too (no availability to apply).
- "Share list": Web Share API with a copy-link fallback using `?ids=<slugs>`; the shared page renders the list read-only for anyone.
- Member since: from the user's `createdAt` year; if missing, hide the line.
- Counts in the nav come from real data (orders, wishlist, travellers).
- Saved travellers section (Q29): list, add and delete through the existing endpoints inside `/account` (tab "Saved travellers"). They are NOT yet used at checkout (that stays off per M6). Profile and settings: name, phone (PATCH /v1/me) and delete account with a confirm step (existing `DELETE /v1/me` if present; the Developer verifies and hides the control if it does not exist).
- "Pickup hotel" line only if the order stores `pickup`.
- Days to go and "Free cancellation until" are computed in `Asia/Dubai` from the trip date and pickup time (pure helper with tests).

Tasks (each <= 3 files; order T1, T2, T3a, T3b, T4, T5):

- M11-T1: extract views. Files: `src/components/account-view.tsx`, `src/components/wishlist-view.tsx` (moved logic), `src/components/account-panels.tsx` (thin re-export).
- M11-T2: shell. Files: `src/components/account-shell.tsx` (D sidebar, M header + 44px tab row, help card), `src/app/[locale]/account/page.tsx`, `src/app/[locale]/wishlist/page.tsx`.
- M11-T3a: date helpers. Files: `src/lib/trip-dates.ts` (days to go in `Asia/Dubai`, free-cancellation-until from the policy hours and pickup, upcoming/past split), `src/lib/trip-dates.test.ts`.
- M11-T3b: trips list. Files: `src/components/account-trips.tsx` (pills, upcoming card, past rows, Voucher, Change date link, Cancel dialog), `src/components/cancel-dialog.tsx` (refund preview + confirm).
- M11-T4: wishlist + travellers + profile. Files: `src/components/wishlist-view.tsx` (restyle with `package-card`, empty state, share, bottom note), `src/components/saved-travellers.tsx`, `src/components/profile-panel.tsx`.
- M11-T5: copy. `messages/en.json`, `messages/ar.json`.

Acceptance (against the boards at 1440 and 390):

- Logged-out `/account` redirects or prompts login; `/wishlist` works logged out with the bottom note and no sidebar.
- 1440: sidebar + header + pills + trip cards + past card as in items 1 to 5; 390: header with email, scrollable tabs, one-column cards, "Cancel booking", help card last. Wishlist matches items 6 and 7 without the omitted lines.
- A user with 2 orders splits upcoming and past correctly; days-to-go is right for the Dubai time zone (unit test); Cancel shows the refund preview then cancels through the existing endpoint (order status updates); Voucher downloads a PDF; wishlist add/remove from a product page reflects here and in the header count; the guest wishlist merges after login (existing); empty states for no trips, no wishlist, no travellers; traveller add/delete and profile save work; delete account needs a confirm step; `/ar` mirrored (sidebar side, arrows, reference and times LTR spans); G1..G10.
Tests: `trip-dates.test.ts`; Playwright `e2e/account.spec.ts` (@api for the real flows; layout and states at 5 widths x 2 locales with mocked data).

### M12 Trade + Trade login

Boards (read at 1440 and 390 before every task; the boards win): `Trade.dc.html`, `TradeMobile.dc.html`, `TradeLogin.dc.html`, `TradeLoginMobile.dc.html`.
Routes: `/trade` (existing page + `TradeForm`, `POST /v1/partners/apply`), `/trade/login` (new).

TRADE board sections, in order (D = desktop, M = mobile; corrected after a board audit):

1. Peach hero band: kicker "FOR HOTELS AND TRAVEL AGENTS", H1 "Sell Dubai's safest desert safaris", lead, two buttons (orange "Apply for a trade account ->", grey "Partner log in"), a divider and three stats ("38 hotels and agents sell with us", "10 to 15% commission, or net rates", "1 day to approve your account"); on the end side a photo with a white badge card ("DTCM licensed operator / Insured cars, trained drivers"). M: single column; stats stack or 3-up compact.
2. "WHO IT IS FOR / Built for the desk, not just the website": three cards (icon tile, title, sentence): Hotel concierges, Travel agents and tour operators, Corporate and events.
3. "HOW IT WORKS / Selling in three steps": three numbered steps (Apply, We check, Start selling) on the start side; a peach "What every partner gets" card with five tick items on the end side. M: stacked.
4. "APPLY / Open a trade account" form card (D: form on the start side; end column: a dark "Questions first?" card with a green "WhatsApp trade team" button, and an "Already a partner?" card with a grey "Partner log in" button). Form: "What kind of business?" four radio cards (Hotel, Travel agent, Tour operator, Company or events); Company name; City and country; Trade licence number; DTCM or IATA number (optional, hint "Helps us approve you faster."); Your name; Work email; Phone, with WhatsApp; "Guests you could send each month" select (Up to 20, 20 to 100, More than 100); "Anything we should know?" textarea; checkbox "I agree to the partner terms and the privacy policy."; orange "Send application ->" with the note "We reply within 1 working day, Sunday to Friday."

TRADE LOGIN board:
5. D: split card like the consumer login. Start: dark panel with kicker "IN YOUR PORTAL", headline "Everything your desk needs, in one place", four check items (book seats for guests in under a minute, today's pickups for your hotel, commission paid and due, statements and VAT invoices) and a "THIS MONTH, EXAMPLE" card (Bookings 48, Commission earned AED 2,196, Next statement 31 Dec) plus a "Trade team on WhatsApp" link. End: kicker "PARTNER PORTAL", H1 "Partner log in", subline "For hotels, agents and tour operators with a trade account."; Work email; Password with Show; "Forgot password?"; checkbox "Keep me logged in on this device"; orange "Log in"; "Shared desk? Each colleague can have their own login. Ask your account manager."; "Not a partner yet? Apply for a trade account". M: no panel (single column form, same fields).

Corrections made to the earlier plan text: the board application form has far more fields than the API takes (business type, city, DTCM/IATA number, contact name, monthly guests, terms checkbox); the page has side cards ("Questions first?", "Already a partner?"); the login panel shows a fake "this month" example card and promises portal features; the earlier text did not mention the mobile login has no panel.

API facts (verified): `POST /v1/partners/apply` takes `companyName`, `licenceNo`, `email`, `phone`, `message` (plus the existing contact fields); there is no partner portal, no partner role UI and no statements.

Defaults until the owner answers (switchable in one constant or flag; coordinator may change them):

- Q4 trade numbers and benefits: the stats (38, 10 to 15%, 1 day), the commission figures ("10% commission", "net rates", "30-day invoicing", "20 to 300 guests"), the processing promise ("reply within 1 working day, Sunday to Friday") and the WhatsApp hours ("Sunday to Friday, 9 am to 7 pm") are NOT shipped as real claims. They render from ONE content constant `TRADE_CLAIMS` in `src/content/pages/trade.ts`, each element marked `data-placeholder`, and are added to the "Verify before release" list (9b). Stats use bracket placeholders. The "What every partner gets" items that describe things not built (WhatsApp guest updates, monthly statement and VAT invoice, account manager, vouchers with your logo, booking link and QR card, seats held for groups) are part of `TRADE_CLAIMS`, flagged the same way. Only "Live seats for every safari, the same as our website" is stated as fact.
- "Insured cars, trained drivers" and "DTCM licensed operator": use the same wording as the home trust strip (DTCM wording without a number, `[DTCM NO.]` token if a number is needed); the insurance claim is hidden (Q32).
- "Free hotel pickup across Dubai, Sharjah for AED 50 per car" (Q30): omitted; the surcharge is never shown.
- Application form: keep the API payload. `companyName`, `licenceNo`, `email`, `phone` map as today. Business type, city and country, DTCM/IATA number, contact name and monthly-guests band are folded into the message as labelled lines through a pure builder `src/lib/trade-message.ts` (same pattern as the contact form), plus the terms checkbox (required, client side). Licence number stays required (the API requires it); label "Trade licence number", no value invented.
- Q4b (trade login, new Q35): there is no partner portal, so a "Partner log in" entry point leads nowhere useful and the panel promises features that do not exist. Default: build the `/trade/login` page (consumer login variant, same API `POST /v1/auth/login`) but keep it OFF behind `TRADE_LOGIN_ENABLED=false`: while off, the route returns the styled 404, and the hero "Partner log in" button and the "Already a partner?" card are not rendered. When on, partner-role users land on `/account` with a notice. The "this month, example" card and the four portal bullets are NOT built (they are fabricated numbers and unbuilt features); the panel shows a short neutral line instead.
- "Shared desk? ... Ask your account manager" and "Keep me logged in on this device": omitted (no account managers; remember-me unsupported, see M10).
- Terms: the "partner terms" link has no page. Link only the privacy policy (`/legal/privacy`) and use "I agree to the privacy policy and to be contacted about my application."; the partner terms are added when they exist (owner, Q9/Q31 family).

Tasks (each <= 3 files; order T1, T2a, T2b, T3, T4):

- M12-T1: content + landing. Files: `src/content/pages/trade.ts` (typed `{en,ar}` content, `TRADE_CLAIMS`), `src/components/trade-landing.tsx` (hero, who it is for, how it works, partner-gets card, side cards), `src/app/[locale]/trade/page.tsx`.
- M12-T2a: message builder. Files: `src/lib/trade-message.ts`, `src/lib/trade-message.test.ts`.
- M12-T2b: application form. Files: `src/components/message-form.tsx` (`TradeForm` restyle with `ui/field`: radio cards, selects, terms; keep API payload), `src/components/trade-form-success.tsx`.
- M12-T3: trade login (flag-gated). Files: `src/app/[locale]/trade/login/page.tsx` (404 while the flag is off), `src/components/auth-form.tsx` (`variant='trade'`: copy, link to apply, no remember-me), `src/components/auth-shell.tsx` (trade panel variant).
- M12-T4: copy. `messages/en.json`, `messages/ar.json`.

Acceptance (against the boards at 1440 and 390):

- 1440: sections 1 to 4 as above with the side cards; 390: single column, stats do not overflow (stack or compact), radio cards wrap.
- Every claim element listed in `TRADE_CLAIMS` carries `data-placeholder`; the DOM contains none of "38", "10 to 15%", "30-day", "AED 50", "AED 2,196" (Tester greps).
- The form validates (email, required, licence), submits to `/v1/partners/apply` and shows the success state; API down shows a friendly error; the folded message body contains the extra fields; double submit blocked.
- With `TRADE_LOGIN_ENABLED=false`: no "Partner log in" button or card on `/trade`, `/trade/login` shows the styled 404. With it true (test via env): the page works for a partner test user (the Tester reports to the Tech Lead if the seed has none); Arabic mirrored; G1..G10.
Tests: `trade-message.test.ts`; Playwright `e2e/trade.spec.ts` (@api for submit; layout at 5 widths x 2 locales; flag off and on).

### M13 Hardening and cleanup

Scope (owner decision): finish Phase 1 only. Do NOT start or plan Phase 2 (admin) until the owner asks. After the Tester's M13 PASS everyone stops and reports to the coordinator. Admin (`/admin`) must not regress: keep every legacy token alias it needs.

Tasks (each <= 3 files; the Developer takes them in this order; the Tester validates M13 as one module at the end):

- M13-T1: RTL sweep. Files: whichever the Tester's defects list names (split per 3 files); grep for physical utilities (`\b(ml|mr|pl|pr|left|right|text-left|text-right|rounded-l|rounded-r)-`) in `src/components` and `src/app` and fix; no arbitrary exceptions without a comment.
- M13-T2: a11y + performance pass. Files: as needed; add `@axe-core/playwright` as a devDependency (approved; its own commit with the lockfile, `pnpm install --frozen-lockfile` must still pass); `e2e/a11y.spec.ts` runs axe on all Phase 1 routes in en and ar at 390 and 1440 (serious/critical violations = 0; list any accepted exceptions with a reason); image `sizes` audit.
- M13-T3: dead code removal. Delete unused `landing/gallery.tsx`, `video.tsx`, `intro.tsx`, `motion.tsx`, the `effects.tsx` Preloader, legacy tokens and aliases in `tailwind.config.ts` and `globals.css`, `button.tsx` legacy aliases, `account-panels.tsx` re-export shim, the duplicate mock-cart helper in `e2e/cart.spec.ts` (use `e2e/mock-cart.ts`). A repo-wide grep must prove each is unused; keep what admin still needs and write the list into `docs/PHASE2_NOTES.md` (facts only: names kept and where used; no Phase 2 task planning).
- M13-T4: docs. Files: `docs/TEST_CASES.md` (update web cases TC-01 to TC-06, TC-12 promo-error text to the neutral "Code not valid", and screen-only checks; add e2e commands), `README.md` (e2e commands, env flags: `NEXT_PUBLIC_CART_UPSELLS`, `TRADE_LOGIN_ENABLED`, `ORDER_EMAIL_SENT`), `docs/PROJECT_SPEC.md` (decision log: new design system only; the rule 9 colour rule text stays UNCHANGED until the owner answers Q15; the change is listed under Q15 in `docs/RELEASE_CHECKLIST.md` as awaiting the owner).
- M13-T5: release-flag and claims register. Files: `docs/RELEASE_CHECKLIST.md` (new): every feature flag and default (with the file and constant name), every `data-placeholder` location (generated from a grep, by file), the plan section 9b "Verify before release" list, and every owner question still open with the default in force. Facts only; the owner uses it to decide what to switch on.
- M13-T6: backlog fixes (small, each its own commit, Developer may skip an item that is not a clean one-file change and report it):
  - Why us mobile hero photo placement (board `WhyUsMobile`).
  - Failed wishlist sync: a small message/aria-live instead of a silent heart rollback.
  - `next` redirect param after login with open-redirect validation (same-origin relative paths only, tested), optional.
  - Remaining Tester S4 items listed against M3 to M12 that are not claims (icon details, past-row thumbnail at narrow width, tab-row details).
- M13-T7: additive read-only API items, APPROVED by the coordinator and Tech Lead: `hotelPickup` boolean on the catalog card and shared type (Q22), `createdAt` on `GET /v1/me` ("Member since"). Each needs an API test in `apps/api/src/e2e/flows.spec.ts`; the coordinator runs it; the web switches over only after the item is verified against the live API. `hotelPickup` is derived from pickup zones per the Q22 default (same rule as `seedHasHotelPickup`).
- M13-T8: final regression. No code: Tester runs full e2e (all widths, both locales), `pnpm lint typecheck test build`, the API suite, the coordinator's @api run, and a manual walk of the TC-01 to TC-32 screen steps; Tech Lead signs off.

Acceptance: axe serious/critical = 0 on all Phase 1 routes; no physical left/right utilities without a comment; `grep` finds no references to deleted files; admin pages still load and look as before (smoke); `docs/RELEASE_CHECKLIST.md` lists every flag and every `data-placeholder` file; G1..G10 on every Phase 1 route.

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
21. Category chips: which products appear under "All safaris" on the desert page? The seed has about 20 desert products (buggies, quads, camel, dinner, trips) but the board shows exactly six safaris and chips Evening, Morning, Overnight, Private, Balloon, Adventure. Proposed default: chips Evening, Morning, Overnight, Private, Balloon, Adventure (buggy and quad = Adventure); camel, dinner and trips products show under "All" only. Is that right, and should the page headline say "Six ways" (count is data driven; copy must not hard-code the number)?
22. Filters "Hotel pickup" and "Instant confirmation": confirm every safari includes free hotel pickup (we derive it from pickup zones) and that `confirmationType = instant` is the source for "Instant confirmation".
23. Compare table columns "Food" and "Car": the catalog has no food field. Provide a one-line food value per product (BBQ buffet, Not included, ...) or accept deriving "Car" from the variant kind and dropping "Food"?
24. Product reviews: the mobile board shows three review cards (Sophie M., Priya S., Ahmed K.) and "412 reviews for this safari"; the desktop board shows none. Real per-product reviews and counts (source Google/Tripadvisor)? Until answered the block is omitted and the rating line shows only when `ratingCount > 0`.
25. Category stats "180,000+ guests since 2014" and "4.9 ★ / 1,284 Google reviews" (desktop header) are not in the catalog: confirm values or drop (see Q3).
26. Product pickup line "Your driver messages you the evening before" (booking sheet): real service? (see Q13). Also the mobile day chips show the next four days: confirm no blackout/cutoff rules beyond the existing availability API.
27. Cart upsells: the board shows "Private photographer AED 250", "Front-row seats at camp AED 60" and "Upgrade to a private 4x4 + AED 441". Are these real add-ons/options, with those prices, and may customers add them from the cart (API support needed)? Default: section hidden.
28. Promo wording: board shows the "FIRSTTRIP" code and message "AED 50 off your first booking is applied." Is there a first-booking promo and what are the real codes/messages? Default: generic neutral message.
29. Checkout travellers: the board shows saved travellers and "Add a traveller" for signed-in users. Needs an account/traveller API and your rules (what is stored, consent). Default: off; per-guest name rows as today.
30. Pickup areas: the Contact board lists "Free pickup from Dubai Marina, JBR, Palm Jumeirah, Downtown, Business Bay, Al Barsha, Deira, Sharjah (+AED 50)". Confirm the areas and the Sharjah surcharge (a price). Default: card hidden.
31. Legal pages: the boards include full Terms, Privacy, Cookies, Cancellation and What-to-wear text with binding commitments (refund timings, partial refunds, Tabby, hold time, cash refunds). Approve publishing the board text as-is, or supply final text (UAE counsel). Default: new layout with the current short texts.
32. Why us / Safety claims: confirm the six safety rules, the evening timeline, "drivers with 5+ years", "every car on GPS", "cars checked every day", "first aid in every car", and "Insured, full passenger liability cover" are true; supply the figures (12 years, guests since 2014) and the testimonial. Default (coordinator, final): the rules and timeline render from ONE content constant (`WHY_US_SAFETY_CLAIMS` in `src/content/pages/why-us.ts`), every claim element carries `data-placeholder`, and all of them are on the "Verify before release" list below; figures, insurance claim, Tripadvisor claim and testimonial are hidden or placeholders.

### 9b. Verify before release (claims shipped on defaults; owner must confirm or remove)

- Why us / Safety: named trip lead, first aid in every car, cars checked daily, drivers with 5+ years, weather policy (move or refund), every car on GPS, evening timeline times, "not for everyone" list (Q32).
- Home and category: audience tags and hero tab mapping (Q20), "free cancellation 24 to 72 h" wording (Q16).
- Legal pages: current short texts only; board legal text unapproved (Q31). No "Last updated" line until the owner gives a real date (`LEGAL_UPDATED` in `content/pages/legal.ts` is null).
- Trade page: stats, commission and rates, reply-time promise, hours and partner benefits (`TRADE_CLAIMS`) (Q4, Q35).
- Order page: "Your voucher is ready to download" until SMTP is confirmed (ORDER_EMAIL_SENT).
- Pay on the day wording and availability (Q6).

33. Marketing emails: the create-account board offers "Send me offers and new trips, about twice a month". There is no stored consent field. Do you want a newsletter opt-in at sign-up (needs API support and your consent rules)? Default: hidden.
34. Guest bookings joined to a new account ("Your guest bookings are added to it"): is that the intended behaviour (match by email)? Default: shown only if the API already does it.
35. Trade login before the portal: the Partner log in page and its panel promise portal features (book seats, today's pickups, commission, statements) that do not exist. Ship the login page now, or only when the portal exists? Default: built but switched off (`TRADE_LOGIN_ENABLED=false`).

---

## 10. Task count (Phase 1)

M0: 4, M1: 11, M2: 10 (T4 split into T4/T4b, T9 may split), M3: 7, M4: 11, M5: 5, M6: 6, M7: 5, M8: 4, M9: 5, M10: 4, M11: 5, M12: 4, M13: 5. Total about 82 tasks, each <= 3 files.

## 11. Kick-off order for the Developer

M0-T1, M0-T2, M0-T3, M0-T4, then M1-T1 to M1-T11 in listed order (T1 tokens, T2 fonts and layout, T3 Button before any page work), then Tester validation of M0 and M1 together before starting M2.
