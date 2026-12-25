# UI audit: public site (apps/web)

Audit only. No product code was changed. Branch `claude/funny-faraday-fe8oxq`, base commit `5376279`.

## 1. Summary

**Method.** Production build; 39 page states x 7 widths (320, 360, 390, 768, 1024, 1280, 1440) x EN/AR = 546 full-page captures, plus targeted states (USD currency, mobile drawer, booking sheet, sticky bar, cookie banner, keyboard focus, "See all experiences"). Automated checks on every capture (overflow, clipping, tap targets at 768 and below, placeholder text, image sizes, sibling rows) and axe WCAG A/AA at 390 and 1440. Screenshots were then inspected by eye in groups. Not every one of the 546 was looked at individually.

**Environment difference from the brief.** `MONGO_MEMORY=true` could not run (the MongoDB binary download is blocked by the sandbox network). MongoDB 7 ran in Docker as a single-node replica set instead. Data is the seed catalog, so ratings and prices are seed values.

**Screenshots** are in `/tmp/claude-0/s/447587477552/scratchpad/shots/` (not committed, and lost when the session container is reclaimed). Names are `<page>_<locale>_<width>.png`; below, paths are relative to that folder.

**Count:** 2 S1, 11 S2, 12 S3, 6 S4.

**Fix first**

1. **A-01 (S1).** "See all 28 experiences" shows 19 empty 12 px strips on every screen 1024 px and wider, both languages.
2. **B-01 (S1).** Placeholder tokens (`[RATING]`, `[DTCM NO.]`, `[TRN]`, `[OFFICE ADDRESS]` and others) are visible to visitors on every page.
3. **A-02 (S2).** Home hero tabs run off both edges from 640 px to about 850 px and cannot be reached.
4. **A-03 (S2).** The wishlist silently drops saved trips that are not among the first 24 products.
5. **B-02 / B-03 / B-04 (S2).** Unverified ratings and claims, and cancellation and pickup times that contradict each other.

**What passed.** No page-level horizontal scroll in any capture. axe reported 0 violations on 156 captures (it cannot judge text over photos). Apart from inline text links, tap targets at 768 px and below are 44 px or more. A visible 3 px focus outline appeared on the controls sampled with Tab on the home page. No untranslated message keys were visible.

**Corrections to the brief's assumptions**

- The hero tab cards are **not** unequal in height (all 149 px; CSS grid/flex stretches them). The problem is that one label takes 4 lines and the others 2, which leaves empty space and ragged text. The same applies to most card grids: boxes match, text baselines and CTA positions do not.
- There is no About page and no standalone FAQ page. "Why us" and the FAQ blocks on home, listing, product and contact were audited instead.
- Cart and checkout staying in AED when USD is selected is intentional (the spec charges AED). The defect is the copy around it (B-05).

## 2. Findings

Severity: S1 blocker, S2 major, S3 moderate, S4 polish. Paths without a prefix are under `apps/web/src/`.

### A. Broken behaviour and layout

#### A-01 · S1 · Home, "things to do" mosaic · 1024 to 1440, EN and AR

- **Wrong:** After "See all 28 experiences", the 19 extra tiles are 12 px tall with no photo or text (measured: 218 px up to 1023, 12 px from 1024).
- **Screenshot:** `mosaic-all.png`
- **Cause:** `components/landing/adventures.tsx:190-199` renders the second list with no `lg:auto-rows-*`; `components/landing/adventure-tile.tsx:71` uses `lg:h-full`, which collapses because all tile content is absolutely positioned.
- **Fix:** Give the second list the same fixed desktop row height as the first. Add an e2e check that each extra tile is taller than 150 px at 1440.

#### A-02 · S2 · Home hero tabs · 640 to about 850, EN and AR

- **Wrong:** At 640 px the row spans -111 to 751 px; at 768, -47 to 815. The outer tabs (including the selected "Evening Safari") are cut off and there is no scroll.
- **Screenshot:** `home_en_768.png`
- **Cause:** `components/landing/hero-tiles.tsx:89` switches to `sm:overflow-visible sm:justify-center` from 640 px, while six `sm:w-[132px]` tiles plus gaps need about 862 px.
- **Fix:** Keep the scroll row until the six tiles fit, or use a 3x2 / 6-column grid with fluid widths.

#### A-03 · S2 · Wishlist · all widths, both locales

- **Wrong:** Account nav says "Wishlist 4", page says "3 experiences". A saved product outside the first 24 of 32 disappears, including from shared links.
- **Screenshot:** `wishlist_en_1440.png`
- **Cause:** `app/[locale]/wishlist/page.tsx:10` requests `pageSize=24`; `components/wishlist-view.tsx:61` filters saved slugs against that list only.
- **Fix:** Request the whole catalog (other pages use 60) or fetch by the saved slugs.

#### A-04 · S2 · Home mosaic tags · 320 to 390 and 1024

- **Wrong:** "Book separately · AED 149" truncates to "Book separately · …", which hides the price. No title or tooltip.
- **Screenshot:** `home_en_390.png`, `home_en_1024.png`
- **Cause:** `components/landing/adventure-tile.tsx:43-45` (`truncate` in a narrow tile).
- **Fix:** Shorter label on narrow tiles (price first), or allow two lines.

#### A-05 · S3 · Home mosaic · 320 (title), 1024 (arrow)

- **Wrong:** "Sandboarding" is clipped to "Sandboardi" at 320; at 1024 its arrow button is cut by the tile edge.
- **Screenshot:** `home_en_320.png`, `home_en_1024.png`
- **Cause:** `components/landing/adventure-tile.tsx:47-55`: fixed 22 px title with no wrapping rule and a `shrink-0` arrow.
- **Fix:** Smaller title on narrow tiles, `min-w-0` with word breaking, and hide the arrow when the tile is under about 260 px.

#### A-06 · S3 · Home package rows · 320 to 390, EN and AR

- **Wrong:** The pickup and duration line is cut mid-word ("Pickup at your time • 6–7 h"), so the duration is lost.
- **Screenshot:** `home_en_320.png`
- **Cause:** `components/package-card.tsx:98` (`max-md:truncate` on a flex line).
- **Fix:** Let the meta line wrap, or stack the two facts.

#### A-07 · S3 · Trade page · 320

- **Wrong:** The apply form is 317 px wide in a 320 px viewport (3 px right margin instead of 20), and the three hero stats collide (`[COMMISSION][APPROVAL TIME]`). Real values may not collide; recheck with them.
- **Screenshot:** `trade_en_320.png`
- **Cause:** `components/trade-landing.tsx:70` (`grid-cols-3` with no minimum) and the apply grid below line 174 lacking `min-w-0`.
- **Fix:** Stack stats under 360 px; add `min-w-0` to the form column.

#### A-08 · S3 · Floating WhatsApp button · 320 to 390

- **Wrong:** It covers content and controls: the hero description, a wishlist card's "Check availability", account booking details.
- **Screenshot:** `wish390.png`, `vp-home390.png`
- **Cause:** `components/landing/effects.tsx:17-19` (fixed `end-4`, `z-50` on every page).
- **Fix:** Hide while a primary CTA is under it, or move it into the header on small screens (the header already has a WhatsApp icon).

### B. Trust, placeholders and contradictory copy

#### B-01 · S1 · Visible placeholders · all widths, both locales

- **Wrong:** Visitors see bracket tokens.
  - Footer on **every page**: `[DTCM NO.]`, `[TRN]`, `[OFFICE ADDRESS]`, directly under a column that shows a real-looking address.
  - Home: `[RATING]`, `[REVIEW COUNT]`, `[REVIEW QUOTE]`, `[GUEST NAME]`, `[TRIP]`, "Sample" review cards.
  - Listing header: `[RATING]`, `[REVIEW COUNT]`, `[GUESTS]`, `[YEAR]` (`[YEAR]` is missing from the release checklist).
  - Why us: `[YEARS]`, `[GUESTS]`, `[RATING]`, `[SUPPORT HOURS]`, `[DTCM NO.]`.
  - Trade: `[PARTNERS]`, `[COMMISSION]`, `[APPROVAL TIME]`, `[GROUP SIZE]`, `[INVOICING TERMS]`, `[REPLY TIME]`, `[WHATSAPP HOURS]`.
  - In Arabic the brackets reorder ("[REVIEW] COUNT]", "SUPPORT] [HOURS").
- **Screenshot:** `home_en_1440.png`, `home_ar_1440.png`, `why_ar_320.png`, `trade_en_1440.png`
- **Cause:** `content/home-placeholders.ts:8-13`, `components/landing/trust-strip.tsx:22-30`, `components/landing/reviews.tsx:24,50`, `components/listing-header.tsx:61-73`, `components/why-us-shell.tsx:92,165`, `components/trade-landing.tsx:70-80`, `components/site-footer.tsx:116-121`.
- **Fix:** Owner supplies real values, or each element is **hidden** until a value exists. Do not invent numbers. Hiding is the safe default and follows the pattern already used for `LEGAL_UPDATED`. This needs owner approval because the plan currently says to show the tokens.

#### B-02 · S2 · Ratings and safety claims · home, listing, product, order

- **Wrong:**
  - Cards and product pages show "4.8 (126 reviews)", "4.9 · 64 reviews" from seed data, while home says `[RATING]` and plan Q24 says there are no per-product reviews.
  - "24/7 Support", "Help 24/7", "We reply … any hour of the day" although the release checklist (Q18) says the pages make no 24/7 claim.
  - "Fully Insured", "Roll-cage Equipped Vehicles" are shown as facts and are not in the checklist's verify list.
- **Screenshot:** `listing_en_1440.png`, `p-majlis_en_1440.png`, `home_en_1440.png`
- **Cause:** `packages/shared/src/catalog.ts:273-274,408-409,524-525,640-641,729-730`; `apps/web/messages/en.json:348,727,1141-1145,1322` (and `ar.json`).
- **Fix:** Zero the seed ratings (cards already hide at 0). Owner confirms or removes each claim.

#### B-03 · S2 · Free-cancellation window · site-wide

- **Wrong:** Announcement bar says "up to 24 hours on most safaris"; trust strip and package lead say "24 to 72 hours"; the majlis product says 48 hours; listing lead says 24, or 72 for balloon and overnight.
- **Screenshot:** `home_en_1440.png`, `p-majlis_en_1440.png`
- **Cause:** `apps/web/messages/en.json:730,942,1261,1269,1441`; `packages/shared/src/catalog.ts:391` (48 h).
- **Fix:** Owner confirms the policy (Q16); summary copy then says "free cancellation on most trips; see each trip" with no conflicting numbers.

#### B-04 · S2 · Pickup time · home against product page

- **Wrong:** Home says evening pickup 3 PM and the timeline starts 3:00 PM; the classic evening product says 14:30; Why us says 3:15 pm. Formats also differ (12 h vs 24 h).
- **Screenshot:** `home_en_1440.png`, `p-classic_en_1440.png`, `why_en_1440.png`
- **Cause:** `apps/web/messages/en.json:969,986,1036`; `packages/shared/src/catalog.ts:295-320`; `components/product-header.tsx:55-63`.
- **Fix:** Take card and hero times from the catalog, confirm the real time with the owner, and use one time format.

#### B-05 · S2 · Currency copy · home, product, cart, checkout with USD

- **Wrong:** Trust strip says "Prices in AED, VAT included" while every price shows USD. Home, listing and product show USD; cart and checkout switch back to AED with only a small "You will be charged in AED".
- **Screenshot:** `usd-home.png`, `usd-product.png`, `usd-cart.png`
- **Cause:** `components/landing/trust-strip.tsx:19` with `apps/web/messages/en.json:1261` (static string); cart and checkout do not convert by design.
- **Fix:** Make the line currency-aware ("Charged in AED, VAT included"). In cart and checkout, show an approximate converted total beside the AED total when another currency is selected.

### C. Wrapping, card alignment, hierarchy

#### C-01 · S2 · Home trust strip · all widths

- **Wrong:** Items run 1 to 6 lines in one row (at 320: 6 lines beside 2), so the strip looks ragged.
- **Screenshot:** `home_en_390.png`, `home_en_320.png`, `home_en_1440.png`
- **Cause:** `components/landing/trust-strip.tsx:34,38` (equal columns, `items-center`) and strings of very different length (`en.json:1259-1264`).
- **Fix:** Shorten to two or three words each ("Free cancellation"); one column or icon-above-text under 390; drop the rating item until real (B-01).

#### C-02 · S3 · Home hero tabs · all widths

- **Wrong:** "Dune Bashing (4×4 Land Cruiser)" takes 3 to 4 lines, the rest 1 to 2.
- **Screenshot:** `vp-hdr1280.png`
- **Cause:** `components/landing/hero-tiles.tsx:68,124` reuse the long experience name as the tab label.
- **Fix:** Separate short tab label ("Dune bashing") in EN and AR.

#### C-03 · S3 · Card footers and CTA alignment · listing, home, related, wishlist

- **Wrong:** Price and button sit side by side on most cards but wrap to two rows on cards with long prices (balloon AED 1,295 at 768), so neighbouring baselines differ. At 1024 related cards have CTAs 25 px apart. Optional rating and include lines shift content between neighbours.
- **Screenshot:** `home_en_768.png`, `listing_en_1440.png`, `p-majlis_en_1024.png`
- **Cause:** `components/package-card.tsx:209` (`flex-wrap items-end`), `:175,184` (no title clamp, optional rating row).
- **Fix:** One footer layout per breakpoint, two-line title clamp, reserved rating row.

#### C-04 · S3 · Four different product card designs

- **Wrong:** Home package card, listing card, product-page "More safaris" (no CTA, no heart) and order cross-sell differ for the same object.
- **Screenshot:** `p-classic_en_1440.png`, `order_en_1440.png`, `listing_en_1440.png`
- **Cause:** `components/product-related.tsx:44-60` against `components/package-card.tsx` (used by `listing-filters.tsx:876`).
- **Fix:** Use `PackageCard` for related trips.

#### C-05 · S3 · Heading scale · across pages

- **Wrong:** At 1440, H1 is 18, 32, 40, 44, 46, 48, 52 or 72 px depending on the page; section H2 is 32, 36, 38, 40 or 54 px.
- **Screenshot:** `contact_en_1440.png`, `cart_en_1440.png`, `404_en_1440.png`
- **Cause:** Per-page classes, for example `app/[locale]/blog/page.tsx:17`, `app/[locale]/not-found.tsx:8`.
- **Fix:** Agree three H1 sizes (marketing, content, task flow) and one H2 size; apply page by page.

#### C-06 · S2 · Journal, article and 404 pages are not redesigned

- **Wrong:** No breadcrumb or header band, weight-400 headings, legacy teal pill button; they look like another site. 404 copy says "does not match an experience" for any URL.
- **Screenshot:** `blog390.png`, `404-390.png`, `post_en_1440.png`
- **Cause:** `app/[locale]/blog/page.tsx:15-28`, `app/[locale]/blog/[slug]/page.tsx`, `app/[locale]/not-found.tsx:6-16`.
- **Fix:** Restyle with the shared header and the `Button` component.

#### C-07 · S4 · Button shape and height

- **Wrong:** Visible buttons are 44, 46, 48, 54, 56 and 58 px with radius 12, 14 or full pill.
- **Screenshot:** `home_en_1440.png`
- **Cause:** Hand-written classes, for example `components/package-card.tsx:229`, `components/landing/adventures.tsx:173`, against `components/ui/button-variants.ts`.
- **Fix:** Route CTAs through `Button` with two sizes.

#### C-08 · S4 · Mobile chip rows · account, legal, listing

- **Wrong:** The tops of inactive chips are clipped flat (their 1 px ring is cut by the scroll container).
- **Screenshot:** `acc390.png`, `legal390.png`
- **Cause:** `components/account-shell.tsx:250`, `components/long-form.tsx:196` (`overflow-x-auto` with `pb-1` only).
- **Fix:** Add 1 to 2 px top padding.

#### C-09 · S4 · Small wrapping defects · 320

- **Wrong:** Email breaks as "hello@safeadventures / .ae"; trade consent label splits around the "privacy policy" link into two blocks; footer links that wrap ("Hot Air Balloon + Safari Combo") get no extra spacing.
- **Screenshot:** `contact_en_320.png`, `trade_en_320.png`, `home_en_1024.png`
- **Cause:** `components/contact-cards.tsx:100`, `components/message-form.tsx:339-345`, `components/site-footer.tsx`.
- **Fix:** Allow the break only at "@"; wrap the label text in one span; add row padding.

#### C-10 · S4 · Why us "More about" cards

- **Wrong:** Body text is clamped to 3 lines with an ellipsis at every width.
- **Screenshot:** `why_en_1440.png`
- **Cause:** `components/why-us-shell.tsx:233`.
- **Fix:** Shorter teaser strings so nothing truncates.

### D. Arabic / RTL

#### D-01 · S3 · Mixed numerals and time formats

- **Wrong:** Durations and times use Arabic-Indic digits ("٦ ساعات", "٣:٠٠ م"), prices and some times use Western digits ("AED 129", "14:30", "2:30 م", "24 إلى 72").
- **Screenshot:** `sheet_ar.png`, `listing_ar_390.png`
- **Cause:** Hand-typed digits in `apps/web/messages/ar.json:730,969-1010` and `packages/shared/src/catalog.ts` against formatter output in Latin digits.
- **Fix:** Owner picks one digit system (Western is common in the UAE); apply to strings.

#### D-02 · S3 · Ambiguous Arabic pickup time

- **Wrong:** "من الساعة ٢:٣٠" has no م, so it can read as 2:30 at night.
- **Screenshot:** `bar_ar.png`
- **Cause:** `packages/shared/src/catalog.ts:217,320`.
- **Fix:** Add ص/م.

#### D-03 · S4 · Latin punctuation and untranslated input

- **Wrong:** Latin comma inside Arabic lists ("بالغان, طفل واحد").
- **Screenshot:** `cart_ar_390.png`
- **Cause:** List joining in the cart line (`components/cart-line.tsx:79`, also `cart-checkout.tsx:522`, `order-trips.tsx:62`).
- **Fix:** Locale-aware list formatting.

The Arabic copy itself was not reviewed for language quality (release checklist, Q12).

### E. Tap targets and accessibility

#### E-01 · S4 · Support phone link · cart and checkout

- **Wrong:** "+971508343662" is a 102x16 px link and is unformatted (elsewhere "+971 50 834 3662").
- **Screenshot:** `cart_en_390.png`
- **Cause:** `components/cart-checkout.tsx:359` (renders `+{settings.contact.whatsapp}` raw).
- **Fix:** 44 px hit area and the same formatting as the footer.

Contrast of text over photographs (hero card, mosaic titles, review band) is not covered by axe. The gradients looked readable in the captures but were not measured.

### F. Images

#### F-01 · S2 · Page weight

- **Wrong:** Home loads at least 7.3 MB of images and the listing about 4.7 MB, the same on a phone as on desktop. A 92 px thumbnail downloads a 1600 px file.
- **Cause:** `apps/web/next.config.ts` (`images.unoptimized: true`, so `sizes` has no effect); files in `apps/web/public/images`.
- **Fix:** Pre-generate 400 / 800 / 1600 px WebP variants and serve them with `srcset`, or restore the optimizer if hosting allows. Needs a decision before launch.

#### F-02 · S3 · Repeated photos in the listing

- **Wrong:** One buggy photo stands for 6 products; dune-bashing, dune-convoy and campfire for 3 each. Neighbouring cards look like duplicates and the "quad" and "buggy" variants cannot be told apart.
- **Screenshot:** `listing_en_1440.png`
- **Cause:** `imageKey` values in `packages/shared/src/catalog.ts` and `desert-catalog.ts`.
- **Fix:** Real photos per product (owner supplies); until then, do not place the same image side by side.

#### F-03 · S2 · Photos that may not be the advertised experience

- **Wrong:** `glamping.jpg` and `desert-camp.jpg` (same photographer, red-mountain camp) appear to be Wadi Rum, Jordan; `sandboarding.jpg` is credited to Queensland, Australia; `falconry.jpg` has a town in the background; `quad-bike.jpg` and `camel.jpg` look like non-UAE desert. The landscape judgements are visual and unconfirmed; the Queensland credit is in `public/images/CREDITS.md`.
- **Cause:** Stock library in `apps/web/public/images`.
- **Fix:** Replace with photos from the operator's own trips before launch. Showing another country's camp as the product is a consumer-trust risk.

#### F-04 · S3 · Image slot inventory

All files are 1600 px wide. "Max rendered" is the largest CSS size seen in the EN captures. None is upscaled at 1x. Slots rendered 1240 px wide are about 0.65 source pixels per device pixel on 2x screens (slightly soft).

| File (`/images/…`) | Intrinsic, KB   | Max rendered (at)    | Slots (component)                                   | Note                                                                                 |
| ------------------ | --------------- | -------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------ |
| dune-cars          | 1600x2413, 1249 | 1240x480 (home 1440) | hero card (`hero-tiles`), auth panel (`auth-shell`) | portrait cropped to landscape, about a quarter of the height shown; grainy; no faces |
| sunrise-dunes      | 1600x1067, 78   | 1440x568 (home)      | closing band (`landing/cta`), listing card          | heavily compressed                                                                   |
| balloon            | 1600x1061, 361  | 1240x560 (product)   | product hero, mosaic, cards                         | good                                                                                 |
| desert-camp        | 1600x1067, 263  | 1240x560 (product)   | product hero, cards                                 | location doubt (F-03); very dark                                                     |
| dune-buggy         | 1600x2133, 485  | 1240x560 (product)   | product hero, cards, mosaic                         | portrait into wide slot; people would help                                           |
| dune-convoy        | 1600x1067, 321  | 1240x560 (product)   | product hero, cards, account                        | good                                                                                 |
| dune-bashing       | 1600x2397, 288  | 493x588 (home)       | mosaic large tile, cards, order                     | good; guests in the car would help                                                   |
| desert-dinner      | 1600x2399, 656  | 462x289 (home)       | package card, listing                               | empty path; diners would sell it better                                              |
| glamping           | 1600x1067, 279  | 462x289 (home)       | package card                                        | F-03                                                                                 |
| sandboarding       | 1600x2400, 186  | 397x248 (product)    | mosaic, cards, related                              | has people; F-03                                                                     |
| camel-caravan      | 1600x3463, 865  | 388x278 (home)       | mosaic                                              | very tall source; subject tiny in crop                                               |
| fire-show          | 1600x2399, 667  | 388x278 (home)       | mosaic                                              | good                                                                                 |
| camel              | 1600x1200, 259  | 334x216 (listing)    | listing card                                        | a rider would help                                                                   |
| campfire           | 1600x1200, 120  | 334x216 (listing)    | listing card                                        | almost black; people barely visible                                                  |
| desert-footprints  | 1600x1067, 225  | 334x216 (listing)    | listing card                                        | no activity or people                                                                |
| hatta              | 1600x963, 255   | 334x216 (listing)    | listing card                                        | correct place; dark                                                                  |
| lantern-camp       | 1600x1200, 223  | 334x216 (listing)    | listing card                                        | a couple dining would fit the product                                                |
| falconry           | 1600x2000, 418  | 283x278 (home)       | mosaic, listing                                     | F-03                                                                                 |
| henna              | 1600x2397, 343  | 283x278 (home)       | mosaic                                              | looks like a bridal stock shot                                                       |
| quad-bike          | 1600x2133, 479  | 283x278 (home)       | mosaic, listing                                     | parked, no riders                                                                    |
| stargazing         | 1600x2000, 760  | 283x278 (home)       | mosaic                                              | looks flat and dark at tile size                                                     |

**Where people would help most:** home hero (families or guests at the dunes), the camp and dinner cards, quad and buggy cards, and Why us / Safety (a guide doing a briefing; it currently shows cars). Journal, culture, nature, how-we-book, contact and legal pages have no imagery.

## 3. Proposed fix plan

Each task touches at most 3 files. Order is by severity. "Owner" means a decision is needed first.

| #   | Task                                        | Files (max 3)                                                            | Fixes              | Owner |
| --- | ------------------------------------------- | ------------------------------------------------------------------------ | ------------------ | ----- |
| 1   | Test, then fix the collapsed mosaic         | `e2e/home.spec.ts`, `landing/adventures.tsx`                             | A-01               |       |
| 2   | Test, then fix hero tabs on tablets         | `e2e/home.spec.ts`, `landing/hero-tiles.tsx`                             | A-02               |       |
| 3   | Test, then fix wishlist truncation          | `e2e/account.spec.ts`, `app/[locale]/wishlist/page.tsx`                  | A-03               |       |
| 4   | Hide unfilled footer and trust placeholders | `site-footer.tsx`, `landing/trust-strip.tsx`, `lib/placeholders.ts`      | B-01               | yes   |
| 5   | Hide unfilled home review and listing stats | `landing/reviews.tsx`, `listing-header.tsx`                              | B-01               | yes   |
| 6   | Hide unfilled Why us figures                | `why-us-shell.tsx`, `content/pages/why-us.ts`                            | B-01               | yes   |
| 7   | Hide unfilled trade figures; fix 320 layout | `trade-landing.tsx`, `content/pages/trade.ts`                            | B-01, A-07         | yes   |
| 8   | Remove seed ratings                         | `packages/shared/src/catalog.ts`                                         | B-02               | yes   |
| 9   | Claims, cancellation and currency copy      | `messages/en.json`, `messages/ar.json`                                   | B-02, B-03, B-05   | yes   |
| 10  | One source for pickup time; Arabic ص/م      | `packages/shared/src/catalog.ts`, `messages/en.json`, `messages/ar.json` | B-04, D-02         | yes   |
| 11  | Trust strip and tab labels                  | `landing/trust-strip.tsx`, `messages/en.json`, `messages/ar.json`        | C-01, C-02         |       |
| 12  | Mosaic tags and titles                      | `landing/adventure-tile.tsx`                                             | A-04, A-05         |       |
| 13  | Package card meta and footer alignment      | `package-card.tsx`                                                       | A-06, C-03         |       |
| 14  | Related trips use the shared card           | `product-related.tsx`                                                    | C-04               |       |
| 15  | Restyle journal, article, 404               | `blog/page.tsx`, `blog/[slug]/page.tsx`, `not-found.tsx`                 | C-06, part of C-05 |       |
| 16  | Heading scale: account and auth             | `account-shell.tsx`, `auth-shell.tsx`                                    | C-05               |       |
| 17  | Heading scale: cart, checkout, order        | `cart-checkout.tsx`, `order-confirmation-hero.tsx`                       | C-05               |       |
| 18  | Floating WhatsApp on phones                 | `landing/effects.tsx`                                                    | A-08               |       |
| 19  | Chip rows                                   | `account-shell.tsx`, `long-form.tsx`, `why-us-shell.tsx`                 | C-08, C-10         |       |
| 20  | Small wrapping fixes                        | `contact-cards.tsx`, `message-form.tsx`, `site-footer.tsx`               | C-09               |       |
| 21  | Cart help link and Arabic list joining      | `cart-checkout.tsx`, `cart-line.tsx`                                     | E-01, D-03         |       |
| 22  | Arabic digits                               | `messages/ar.json`, `packages/shared/src/catalog.ts`                     | D-01               | yes   |
| 23  | Button sizes                                | `package-card.tsx`, `landing/adventures.tsx`, `ui/button-variants.ts`    | C-07               |       |
| 24  | Image variants (design first, then split)   | `next.config.ts`, `lib/media.ts`, one build script                       | F-01               | yes   |
| 25  | Replace photos                              | owner supplies files; `public/images/CREDITS.md`, catalog `imageKey`s    | F-02, F-03         | yes   |
