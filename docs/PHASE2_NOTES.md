# Phase 2 notes (facts only)

What the admin pages (`/admin`) still read from the Phase 1 code, and what is present but not imported. No plans, no tasks.

## Admin files

`apps/web/src/app/[locale]/admin/page.tsx` renders `components/admin-console.tsx`, which uses `admin-home-content.tsx`, `admin-journal.tsx`, `admin-kit.tsx` and `admin-text.tsx`. `AdminView` lives in `components/account-panels.tsx`.

## Legacy design tokens still read

Colour classes (names as defined in `apps/web/tailwind.config.ts`, backed by CSS variables in `apps/web/src/app/globals.css`) and the files that use them:

| Token                 | Used in                                                                                                                                                                                                                       |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `brand-*`             | `admin-console.tsx`, `safari-card.tsx`, `product-card.tsx`, `app/[locale]/not-found.tsx`, `app/[locale]/[category]/page.tsx`                                                                                                  |
| `gold`, `gold-dark`   | `admin-kit.tsx`, `admin-text.tsx`, `admin-console.tsx`, `account-panels.tsx`, `safari-card.tsx`, `product-card.tsx`, `app/[locale]/[category]/page.tsx`                                                                       |
| `sand-*`              | `admin-home-content.tsx`, `admin-journal.tsx`, `admin-kit.tsx`, `admin-text.tsx`, `admin-console.tsx`, `account-panels.tsx`, `newsletter-form.tsx`, `safari-card.tsx`, `product-card.tsx`, `app/[locale]/[category]/page.tsx` |
| `jet`                 | `admin-console.tsx`, `safari-card.tsx`, `product-card.tsx`                                                                                                                                                                    |
| `accent`              | `product-card.tsx`                                                                                                                                                                                                            |
| `desert-gold`, `dune` | `landing/quick-booking.tsx` (not imported anywhere)                                                                                                                                                                           |

Font aliases: `font-display` is still used by 12 files (admin pages, `safari-card.tsx`, `product-card.tsx`); it points at the same UI font as `font-sans`.

CSS helpers still used: `.gold-hover` (`safari-card.tsx`, `product-card.tsx`), `.glass-dark` (`landing/quick-booking.tsx`), `.no-scrollbar`.

## Button variants

`cta` is used by `admin-home-content.tsx`, `admin-journal.tsx`, `admin-text.tsx`, `safari-card.tsx` and `product-card.tsx`. `light` is used by `order-side-cards.tsx`.

## Present but not imported anywhere (found by repo-wide grep, not deleted)

- `components/landing/quick-booking.tsx` (`QuickBooking`)
- `components/landing/device.ts`
- `components/newsletter-form.tsx` (`NewsletterForm`)
- `MessageForm` in `components/message-form.tsx` (the contact page uses `ContactForm`, the trade page `TradeForm`)

## Removed in Phase 1 cleanup

`landing/gallery.tsx`, `landing/intro.tsx`, `landing/showcase.tsx`, `landing/video.tsx`, `landing/motion.tsx`, `SandParticles` and `Preloader` from `landing/effects.tsx`; `app/[locale]/template.tsx` (sand-wipe) and the film-grain overlay; the re-export lines in `account-panels.tsx`; the colours `cta`, `sunset`, `dusk`, `night`, `ember`, `charcoal`, `royal-gold`, `champagne`; the font aliases `poster`, `body`, `kufi`; the CSS classes `.glass`, `.btn-heat`, `.text-sunset-gradient`, `.drop-letter`, `.dust-puff`, `.pulse-ring`, `.text-gold-metal`, `.lux-surface`, `.lux-deep`, `.text-gold-ink` and their keyframes.

## Known, not fixed

The admin's selected tab is dark text (`text-jet`) on `bg-gold`, which now resolves to the darker terracotta, so its contrast is low.
