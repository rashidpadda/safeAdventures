# safeAdventures — manual test cases

Use these to walk every flow that ships in this slice. Admin stays inside the same site at `/admin`. Mark each case Pass or Fail in the log at the bottom.

## Automated coverage

`pnpm test` runs the automated suite. [apps/api/src/e2e/flows.spec.ts](../apps/api/src/e2e/flows.spec.ts) boots the real API on in-memory MongoDB and checks the API side of TC-01 to TC-05 and TC-07 to TC-32 (each test name carries its TC number), and [apps/api/src/e2e/admin-cms.spec.ts](../apps/api/src/e2e/admin-cms.spec.ts) covers TC-33 to TC-38, TC-41 and TC-42, [apps/api/src/e2e/pay-on-arrival.spec.ts](../apps/api/src/e2e/pay-on-arrival.spec.ts) covers TC-39 and TC-40, plus seat holds, sold-out slots, double payment confirmation and account deletion. The screen-only checks still need a person: the cookie notice, RTL layout, the USD display (TC-06), the calendar link, and how the pages look.

Browser checks run with Playwright, in five viewports (320, 360, 390, 1024, 1440) and both languages:

```bash
pnpm --filter @safeadventures/web e2e                          # everything that does not need the API
E2E_API=1 pnpm --filter @safeadventures/web e2e                # also the @api tests (API running with MONGO_MEMORY=true)
pnpm --filter @safeadventures/web exec playwright test e2e/a11y.spec.ts   # axe on every Phase 1 route
```

Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an installed Chromium instead of running `pnpm --filter @safeadventures/web e2e:install`. For a full `@api` run set `THROTTLE_LIMIT=10000` on the API so the rate limiter does not interfere.

## Before you start

1. From the repo root: `cp .env.example .env` if `.env` is missing, then `pnpm install` and `pnpm dev`.
2. Storefront: http://localhost:3000/en (Arabic: http://localhost:3000/ar). If port 3000 is already taken, use the port Next prints and keep using that origin for the whole session.
3. API health: http://localhost:4000/v1/health should say the database is up. Swagger: http://localhost:4000/docs.
4. With `MONGO_MEMORY=true`, the catalog and every booking disappear when the API process stops. Finish a flow before restarting the API, or set `MONGO_MEMORY=false` and run `docker compose up -d` first.
5. Checkout charges AED through the dev adapter when `STRIPE_SECRET_KEY` is empty. No card is taken. The page says the local booking uses the dev payment adapter.
6. Use a private window when a case says “fresh guest”, so old `sa_guest`, `sa_access`, and `sa_wishlist` cookies do not leak into the next case.

Seeded admin: `admin@safeadventures.test` / `SafeAdmin!2026`

Promo: `WELCOME10` — 10% off when the cart is at least AED 200.00. Valid through 2027.

Prices below are for a **weekday** (Sunday–Thursday). Friday and Saturday on the Golden Hour shared seat are 15% higher (adult AED 286.35, child AED 200.10). Today’s 15:00 safari is closed once you are inside the 3-hour cutoff, so pick a date at least two days ahead.

| Product                                                        | Where                  | What to expect                                                                                                                                     |
| -------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Golden Hour dune safari                                        | Desert safaris, Dubai  | Shared seat AED 249.00 adult / AED 174.00 child. Private vehicle AED 899.00 once, minimum 2 guests. Slot 15:00. Free cancel until 24 hours before. |
| Red dune buggy session                                         | Desert safaris         | Adult only, 16+, one driver, AED 349.00. Children are refused.                                                                                     |
| Private majlis camp                                            | Desert safaris         | One vehicle AED 1,499.00, minimum 2 guests.                                                                                                        |
| Lexus ES 300h with driver (slug `executive-sedan-with-driver`) | Rent a car with driver | 5 hours AED 350.00, 10 hours AED 600.00, for the car (1–4 passengers). Extra hour AED 70.00, outside Dubai AED 100.00.                             |
| Driver for your own car                                        | Rent a car with driver | On request. 3 hours AED 180.00. After payment the order is paid, not confirmed. Free cancel until 24 hours before.                                 |

## 1. Catalog

### TC-01 Home, English

1. Open `/en`.
2. Accept the cookie notice.
3. Check the hero with its tab row and Book button, the package cards, the experiences, the itinerary, the trust strip, the reviews, the FAQ and the closing call to action.

**Expected:** Title mentions Safe Adventures. Package cards show **From AED** prices that match the catalog. Figures that are not confirmed (rating, review count, guests, years) show as bracket placeholders such as `[RATING]`, and the sample review cards say so. The cookie notice does not come back after a refresh. No “sample catalog” banner while the API is up. No horizontal scroll at 320, 360 or 390 px.

### TC-02 Home, Arabic

1. Choose **العربية**.

**Expected:** URL is `/ar`. The page direction is right-to-left (`dir="rtl"`) and arrows, carousels and the hero mirror. Prices still show AED. **English** switches back to `/en` and keeps the page you were on.

### TC-03 Search

1. In the header search, type `dune` and wait for the list.
2. Open the first result.
3. Repeat on `/ar` with `كثبان`.

**Expected:** Matching products appear. The English hit opens `/en/<category>/<product>`. A one-letter query shows nothing.

### TC-04 Listing filters

1. Open **Desert safaris**.
2. Use a chip (Evening, Morning, Overnight, Private, Balloon, Adventure) and read the count line.
3. Open **Filters** (a side column on desktop, a sheet on phones), move the price slider and choose **Show experiences**.
4. Add a second filter, then remove one tag and use **Clear all**.
5. Sort, then open **Compare** with two or more cards ticked.

**Expected:** The count follows every change, active filters show as tags, and an empty result shows the empty state with a clear action. The price limit hides products whose from-price is higher. The compare table scrolls inside its own box. Nothing overflows horizontally at 320 px.

### TC-05 Product page

1. Open a safari.
2. Read the gallery, the facts row, the tabs (overview, itinerary, included, good to know), the cancellation line, and the related safaris.
3. Open the meeting-point link.
4. Tap the heart (**Save**).

**Expected:** The cancellation line is taken from the product's own policy (for example free until 24 hours before). The heart fills and the header wishlist count goes up. On phones the book bar sits at the bottom and opens the booking sheet. Signed in, the heart is also kept on the account.

### TC-06 Currency is display-only

1. In the header menu (or the footer), switch currency to USD.
2. Note the “about” amount after you pick a date and a time.
3. Add to cart and open checkout.

**Expected:** The card can show a USD figure. Cart and checkout still say you will be charged in AED, and the pay amount is the AED total. Switch back to AED before the money cases below so the figures match.

### TC-07 Weekday quote

1. Fresh guest. Open Golden Hour, shared seat.
2. Pick a Thursday at least two days ahead and **15:00**.
3. Set adults 2, children 1, infants 1.

**Expected:** Total is **AED 672.00** (249 + 249 + 174). The infant adds nothing. The line says seats are held for 15 minutes once checkout starts, not when the item is in the cart.

### TC-08 Weekend quote

1. Change the date to the next Friday or Saturday. Keep 2 adults.

**Expected:** Total becomes **AED 572.70** (286.35 + 286.35) before any child.

### TC-09 Private vehicle is charged once

1. Switch the option to **Private vehicle**.
2. Set adults to 2, then to 4.

**Expected:** Both totals are **AED 899.00**. Adults below 2 are rejected when you try to add the item (minimum 2).

### TC-10 Adult required, and adult-only buggy

1. On the shared safari, set adults to 0 and children to 1, pick a slot, and add to cart.
2. Open **Red dune buggy session**. Set children to 1 and try to add it.

**Expected:** The safari is refused because there is no adult. The buggy refuses the child. One adult at AED 349.00 can be added.

### TC-10a Car with driver packages

1. Open **Rent a car with driver**. Check the class chips: **Luxury sedan** shows only the Mercedes-Benz S-Class and BMW 7 Series, and **All cars** shows 8 cars plus **Driver for your own car** below them. Check **WhatsApp** on a card opens WhatsApp with the car's name in the message.
2. Open **Lexus ES 300h** with **Book online**.
3. Check the booking box shows **Package**, **Pickup time**, and **Passengers** (no child or infant fields).
4. Pick **5 hours**, a date two days ahead, 10:00, 3 passengers. Then switch to **10 hours**. Then tick **Extra hour**.

**Expected:** Totals are AED 350.00, then AED 600.00, then AED 670.00. The price does not change with the number of passengers. 5 passengers are refused (4 seats).

### TC-11 Add-on

1. On the safari, keep 1 adult and tick **Photo set from the lead**.

**Expected:** Total is **AED 324.00** (249 + 75).

### TC-12 Cart and promo

1. Add the weekday shared safari for 1 adult (AED 249.00).
2. Open the cart. Apply `NOPE` first.
3. Apply `WELCOME10`.
4. Remove the item.

**Expected:** `NOPE` leaves the total at AED 249.00 and shows the neutral message **Code not valid**. With `WELCOME10`, subtotal AED 249.00, discount AED 24.90, VAT included AED 10.67, total due **AED 224.10**. There is no “remove promo” button yet; removing the line clears the cart. An empty cart offers a link back to the catalog.

## 3. Guest checkout

### TC-13 Dev payment and voucher

1. Fresh guest. Add the weekday shared safari, 1 adult, date at least two days ahead, 15:00.
2. Apply `WELCOME10`. Checkout.
3. Contact: your name, a real-looking email you control for this test, phone `+971501112233`.
4. Lead traveller: first and last name. Add one optional other traveller.
5. Choose **Pay**.

**Expected:** The dev-adapter sentence is visible before pay. You land on `/orders/SA-…` with **You are booked.** and **AED 224.10**. The cart count returns to 0. **Download voucher** returns a PDF named like `V-…….pdf`. **Add to calendar** opens a Google Calendar draft for that date. If Mailhog is running, the confirmation is in http://localhost:8025. If not, an HTML file appears under `apps/api/storage/outbox/`.

### TC-14 Server ignores a tampered price

1. Add an item, then in the browser devtools change the displayed total text to AED 1.00.
2. Pay.

**Expected:** The confirmation total is still the server total (AED 249.00, or AED 224.10 with `WELCOME10`), not 1.00.

### TC-15 Same-day cutoff

1. Open the Golden Hour safari and pick **today** if the current Gulf time is after 12:00.

**Expected:** 15:00 is missing or the error says the cutoff has passed. A date two days ahead still offers 15:00.

### TC-16 On-request product

1. Book **Driver for your own car**, 3 hours (AED 180.00), on a date two days ahead, pickup 08:00, and pay.

**Expected:** Status copy is payment received / waiting for confirmation, not “You are booked.” `WELCOME10` does not reduce AED 180.00, because that is under the AED 200.00 minimum. Keep this reference for TC-24.

## 4. Find booking, account, wishlist

### TC-17 Find booking

1. Sign out, or use a fresh window.
2. Open **Find my booking**.
3. Enter the email and reference from TC-13.
4. Repeat with the right reference and a wrong email.

**Expected:** The matching pair opens the same confirmation and voucher. The wrong email shows that the booking could not be found.

### TC-18 Register and login

1. Open **Create an account**. Try password `short`.
2. Register with a name, a new email, and `SafeGuest!2026`.
3. There is no Log out button yet. Use a new private window, then log in with that email and password.
4. Open **Forgot password**, submit the same email, and read the API log.

**Expected:** `short` is rejected (8 characters, with a letter and a number). A good password lands on **Your account**. Wrong password says the details were not recognised. Forgot password always shows the same “if that email is registered” sentence. In local dev the API log prints a reset link. Opening it and setting `NewGuest!2026` lets you log in with the new password.

### TC-19 Wishlist survives login

1. As a guest, save Golden Hour from its page.
2. Register or log in.

**Expected:** `/wishlist` lists Golden Hour before and after login. The account page still loads.

### TC-20 Account profile

1. While logged in as the customer, change the phone and save.
2. Refresh.

**Expected:** The new phone is still there. Bookings made as a guest in another browser do not appear here. Bookings made while this account is logged in do appear, with a link to the confirmation.

## 5. Admin (same site, role gated)

Log in as `admin@safeadventures.test` / `SafeAdmin!2026`, then open `/en/admin`. It opens the bookings screen; the other screens are in the menu.

### TC-21 Customer cannot open operations

1. Log in as the customer from TC-18.
2. Open `/en/admin`.

**Expected:** “No access”. No admin menu, no order list and no revenue figure. Signed out, the same address opens the login page instead.

### TC-22 Admin sees the guest booking

1. Log in as admin.
2. Open `/en/admin`.

**Expected:** **Bookings today** is at least 1 after TC-13. **Revenue today** includes AED 224.10 if that booking was paid today. The order row shows `SA-…`, the guest email, and `confirmed`.

### TC-23 Admin cancel and refund

1. On that row, choose **Cancel and refund**.
2. Reload `/admin`.
3. Find the booking with the guest email and reference.

**Expected:** The row status becomes `refunded`. Find-booking shows the booking as refunded. The voucher is no longer a live ticket for that departure. Cancelling the same order again does not create a second refund.

### TC-24 Customer cancel inside the free window

The confirmation page has no Cancel button. This flow is the API, which is what the account page will call later.

1. As a guest, book a second Golden Hour seat at least two days ahead and pay. Note the reference and email.
2. In Swagger (`/docs`) or with curl, `GET /v1/orders/lookup?email=…&reference=SA-…` and copy `id`.
3. `POST /v1/orders/{id}/cancel` with body `{ "email": "the same email" }`.
4. Open Find my booking again.
5. Repeat steps 2–3 for the driver order from TC-16.

**Expected:** The safari response includes `status: "refunded"` and `refundMinor: 24900` (or `22410` if `WELCOME10` was applied). Find-booking shows the booking as refunded. The driver order is refunded in full (`refundMinor: 18000`) even though it was never confirmed.

## 6. Content and other forms

### TC-25 Journal, why us, legal

1. Open **Journal** and one post.
2. Open **Why us**.
3. Open Terms, Privacy, Cookies, Cancellation, and What to wear.
4. Open `/en/passes` and `/en/events`.

**Expected:** Three journal posts render in English and Arabic. Legal pages include the counsel-review sentence. Passes and events were removed, so both show the not-found page.

### TC-26 Newsletter, contact, trade

1. Subscribe with `news@example.com` on the home page.
2. Send the contact form (message at least 10 characters).
3. Submit the trade form with a company name, a licence number, email, and phone.

**Expected:** Each form shows its success sentence. A second subscribe of the same email does not crash. Empty required fields stay on the form.

### TC-27 Unknown URL

1. Open `/en/does-not-exist`.

**Expected:** The not-found page offers a way back home. It is not a blank error.

## 7. API spot checks

These are optional if you already passed the screens above. Use http://localhost:4000/docs or curl.

| Case  | Call                                               | Expected                                                |
| ----- | -------------------------------------------------- | ------------------------------------------------------- |
| TC-28 | `GET /v1/health`                                   | Mongo ready.                                            |
| TC-29 | `GET /v1/catalog/products?category=desert-safaris` | Golden Hour, `bookable: true`, price in fils (`24900`). |
| TC-30 | `POST /v1/auth/google` with `{}`                   | 501 until `GOOGLE_CLIENT_ID` is set.                    |
| TC-31 | `POST /v1/checkout/start` with no cart cookie      | 4xx, no order created.                                  |
| TC-32 | `GET /v1/admin/summary` with no cookie             | 401. Same call after a customer login is 403.           |

## 8. Airport transfers and admin editing

### TC-33 Safari pickup note

1. Open **Classic Evening Safari** and book 2 adults.
2. At checkout write your hotel in **Pickup address or hotel**, then pay.

**Expected:** The order and the confirmation email show the pickup note.

### TC-34 Admin editing is for admins only

1. Log out and open `/en/admin`. Then log in as a customer and open it again.

**Expected:** Both see the access message. No editing tabs.

### TC-35 Change a price

1. Log in as admin, open `/en/admin`, **Products and prices**, edit **Lexus ES 300h with driver**.
2. Change Package 2 (10 hours) **Per car price** to 650 and the **Trips outside Dubai** extra to 120. Save.
3. After about 30 seconds, open **Rent a car with driver**.

**Expected:** "Saved" message. The Lexus card shows AED 650.00 / 10 hours and +AED 120.00 outside Dubai. A 10-hour quote is AED 650.00. An empty English name or a time like `8am` is refused with a message.

### TC-36 Hide, duplicate, delete

1. Set a product to **Hidden** and save. Its page now shows not-found.
2. **Duplicate** a car. The copy is hidden. Change its name, web address, and photo (upload one), set it **Live on the website**, save.
3. Delete the copy.

**Expected:** The copy appears in its listing with the uploaded photo and can be booked. After delete it is gone from the site.

### TC-37 Switch a service off

1. **Services** tab: untick **Offered on the website** for Airport transfers. Save.

**Expected:** Airport transfers leaves the menu, the hero, the home page, search, and its listing. Its product pages show not-found. Tick it again and rename it; the new name shows in the menu.

### TC-38 Site settings and sections

1. **Site and sections** tab: change the WhatsApp number, phone, email, and address. Change the hero title. Untick **Questions**. Save.

**Expected:** Within about 30 seconds the footer, contact page, and every WhatsApp button use the new details, the hero shows the new title, and the questions section is gone from the home page. Turning the announcement bar off hides it on every page.

## 9. Payments and the UAE-wide fleet

### TC-39 Pay on the day (no card provider set up)

Run the live site without `STRIPE_SECRET_KEY` (or with `PAYMENT_PROVIDER=pay_on_arrival`).

1. Add a car or a transfer to the cart and open checkout.
2. Read the note above the form, fill in the form, and press **Confirm booking**.
3. Cancel the booking from the order page or the account.

**Expected:** The note says nothing is paid now and payment is due on the day in cash or by card. The booking is confirmed at once and the page says payment is due on the day. The confirmation email shows the total to pay on the day. Cancelling refunds nothing because nothing was charged.

With `STRIPE_SECRET_KEY` set, the button reads **Continue to secure payment** and opens Stripe's payment page. After paying you return to the booking page and the booking is confirmed by the `checkout.session.completed` webhook.

### TC-40 Desert adventures only

1. Open the menu, the home page and `/en/car-with-driver`.

**Expected:** Only desert adventures are offered. The car and airport pages return "not found", and no car or transfer appears in search.

## 10. Content managed from the admin

### TC-41 Home page content and wording

1. Admin, **Home page content** tab: change the hero video, set your own figures under the hero, hide one adventure, change another adventure's photo and thrill level, add an extra adventure, hide one package, replace the gallery with your own photos (upload one), and write your own questions. Save.
2. **Website text** tab: search for "CHOOSE YOUR THRILL", change the English and Arabic wording, and save. Then try removing `{count}` from "{count} adventures".

**Expected:** Within about 30 seconds the home page shows every change in English and Arabic. Hidden cards and packages are gone, the extra adventure appears under its tab, and the gallery shows only your photos. Wording that drops a placeholder such as `{count}` is refused with a message. **Reset** on any item brings back the built-in content.

### TC-42 Journal articles

1. Admin, **Journal** tab: write a new article in English and Arabic, save, and open it on the website.
2. Edit its title, then delete it.

**Expected:** The article appears in the journal list and opens at its web address. The edit shows on the website, and after deleting it the address returns "not found".

## Result log

| Case                                         | Pass / Fail | Notes |
| -------------------------------------------- | ----------- | ----- |
| TC-01 Home, English                          |             |       |
| TC-02 Home, Arabic                           |             |       |
| TC-03 Search                                 |             |       |
| TC-04 Listing filters                        |             |       |
| TC-05 Product page                           |             |       |
| TC-06 Currency is display-only               |             |       |
| TC-07 Weekday quote                          |             |       |
| TC-08 Weekend quote                          |             |       |
| TC-09 Private vehicle is charged once        |             |       |
| TC-10 Adult required, and adult-only buggy   |             |       |
| TC-10a Car with driver packages              |             |       |
| TC-11 Add-on                                 |             |       |
| TC-12 Cart and promo                         |             |       |
| TC-13 Dev payment and voucher                |             |       |
| TC-14 Server ignores a tampered price        |             |       |
| TC-15 Same-day cutoff                        |             |       |
| TC-16 On-request product                     |             |       |
| TC-17 Find booking                           |             |       |
| TC-18 Register and login                     |             |       |
| TC-19 Wishlist survives login                |             |       |
| TC-20 Account profile                        |             |       |
| TC-21 Customer cannot open operations        |             |       |
| TC-22 Admin sees the guest booking           |             |       |
| TC-23 Admin cancel and refund                |             |       |
| TC-24 Customer cancel inside the free window |             |       |
| TC-25 Journal, why us, legal                 |             |       |
| TC-26 Newsletter, contact, trade             |             |       |
| TC-27 Unknown URL                            |             |       |
| TC-28 Health                                 |             |       |
| TC-29 Catalog price in fils                  |             |       |
| TC-30 Google sign-in not live                |             |       |
| TC-31 Checkout without a cart                |             |       |
| TC-32 Admin route is role gated              |             |       |
| TC-33 Safari pickup note                     |             |       |
| TC-34 Admin editing is admin only            |             |       |
| TC-35 Change a price                         |             |       |
| TC-36 Hide, duplicate, delete                |             |       |
| TC-37 Switch a service off                   |             |       |
| TC-38 Site settings and sections             |             |       |
| TC-39 Pay on the day                         |             |       |
| TC-40 Desert adventures only                 |             |       |
| TC-41 Home page content and wording          |             |       |
| TC-42 Journal articles                       |             |       |
