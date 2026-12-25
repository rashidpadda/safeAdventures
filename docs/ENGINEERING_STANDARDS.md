# Engineering standards (Phase 2)

Every Phase 2 task follows this file. The Tester reviews every task against section 9. If a rule is wrong for a case, ask the Tech Lead **before** breaking it; an agreed exception is written as a comment next to the code with the reason.

Scope: all new and changed code. Old code is brought up to standard only when a task touches it.

## 1. Layers

| Layer                                                    | Lives in                                            | May use                         | Must not                                     |
| -------------------------------------------------------- | --------------------------------------------------- | ------------------------------- | -------------------------------------------- |
| Contract: zod schemas, types, permission map, pure rules | `packages/shared/src/admin/`                        | zod, other shared code          | import from `apps/*`, do I/O                 |
| Admin route                                              | `apps/web/src/app/[locale]/admin/<module>/page.tsx` | feature components              | hold logic; a route composes and stays short |
| Feature components and hooks                             | `apps/web/src/components/admin/<module>/`           | kit, client interface, contract | call `fetch`, compute money or permissions   |
| Admin kit                                                | `apps/web/src/components/admin/ui/`                 | design tokens                   | know about any module                        |
| Data client                                              | `apps/web/src/lib/admin-api/`                       | contract, `authFetch`           | hold UI state                                |
| API module                                               | `apps/api/src/admin/<domain>/`                      | contract, models                |                                              |

For the admin API, `docs/BACKEND_STANDARDS.md` adds rules and wins where it differs (a repository is required).

API flow is one direction: **controller** (HTTP, guard, validation) → **service** (business rules) → **model**, with a `*.repository.ts` only when a query is shared or longer than about 15 lines. No business logic in controllers or React components.

## 2. Contract first

- **Field names:** use the stored (database) name. Use a different name only when the stored one breaks section 4 (booleans `is/has/can`, full words, dates that say what they are), is misleading, or the field is derived or flattened. The mapping lives in the API service, never in the screen.
- Each endpoint has a request schema and a response schema in `packages/shared/src/admin/<domain>.ts`. Types are `z.infer` of those schemas. Nothing is typed twice.
- The API validates input with the same schema (`ZodValidationPipe`) and documents it in Swagger.
- The web talks to one typed client interface per module. Two implementations: `mock` and `http`. Screens never know which.
- The `http` client parses responses with the schema. The API spec asserts `schema.parse(body)` succeeds with **strict** objects, so an extra or missing field fails a test.

**Mock data safety** (mandatory):

- Each module is `legacy`, `mock` or `live` in one file, `lib/admin-api/registry.ts`.
- Mock data is used only when `NEXT_PUBLIC_ADMIN_DATA=mock`. A production build with that value **fails**, unless `ADMIN_ALLOW_MOCK_BUILD=1` is also set (e2e only). It fails even with that variable when `VERCEL_ENV=production`. The e2e mock build uses its own output folder (`.next-mock`) and port. No deploy file or pipeline may set the variable.
- A mock screen shows a "Sample data" banner. A mock action never claims that something real happened.
- Without the mock flag, a module that is not `live` shows the old working screen if one exists, else "Not available yet".
- Mock fixtures contain invented, obviously fake people (`Test Guest 01`, `@example.test`), never names or figures from the boards.

## 3. Size and structure

- Component file: at most 200 lines. Other source file: at most 250. Function: at most about 40 lines of logic. In a React component the returned JSX does not count towards that, but a JSX return over about 60 lines is split into sub-components. Test and fixture files are exempt.
- One exported component per file. No "utils" or "helpers" dumping files; name a file after what it does.
- Folders: `components/admin/bookings/{bookings-table.tsx, bookings-filters.tsx, use-bookings.ts}`. A folder with more than about 12 files gets a `README.md` or sub-folders.
- `admin-console.tsx` is dismantled. Nothing is added to it.
- A function used twice is shared once. No copy-paste between modules.

## 4. Naming

- Full words: `bookingStatus`, `refundAmountMinor`. Not `rs`, `tmp`, `d`, `x`, `data2`. (`id` and a `key` in a map are fine.)
- Money ends in `Minor` (integer minor units) with a currency; dates say what they are (`tripDate`, `createdAt`).
- Booleans start with `is`, `has` or `can`. Handlers: `handleSave` inside, `onSave` as a prop. Hooks: `useX`.
- Files are `kebab-case.ts(x)`; API files `<domain>.controller.ts`, `.service.ts`, `.module.ts`, `.spec.ts`.

## 5. TypeScript

- `strict` stays on. No `any`, no `as` to silence an error, no `@ts-ignore`.
- No `!` without a one-line comment saying why it cannot be null.
- `switch` on a union is exhaustive (`const never: never = value` in the default).
- External input is `unknown` until a schema parses it.

## 6. UI

- WCAG 2.1 AA: keyboard reachable, visible focus, labelled controls, tables with headers, dialogs trap and restore focus, colour never the only signal. axe: 0 serious or critical.
- Widths: 1440 matches the board; 1024 has no page overflow (tables scroll inside their container); 390 matches the Mobile board where one exists. Tap targets ≥44px.
- Design tokens only. **No `brand-*`, `gold`, `sand-*`, `jet` or hex values in new code.**
- Logical utilities (`ps-`, `me-`, `start-`), so RTL can come later.
- Admin strings live in a typed `strings.ts` per module, never inline in JSX.
- Every screen has loading, empty, error and no-permission states.
- While a change is being sent, its dialog or form cannot be dismissed or sent again, and a failure is always shown.
- Text inputs keep what the user types; trim when the value is sent, not on each keystroke.
- A page number past the end of a list shows a page that exists, never an empty table.
- A save sends only the fields the person changed, compared with what they started from, so it cannot put back a value someone else has since changed.
- A hidden or disabled input is never sent.
- A control with no working backend is not rendered (the "Sample data" preview is the only exception).

## 7. Security

- Every admin endpoint: authentication, active staff, explicit permission (`@Can`). The route-walking spec must cover it.
- Every mutation and export writes an audit entry (actor, action, entity, before/after where money, price, role or settings change).
- Validate and whitelist all input; escape search regex; neutralise CSV formulas; never log tokens, passwords or card data.
- Secrets only in environment variables. No real personal data in fixtures or tests.
- Money changes are idempotent and safe under two simultaneous requests.

## 8. Testing

- Logic: unit tests. API: the failing spec is written first. Screens: a Playwright spec each, at 1440 and 1024, plus 390 where a Mobile board exists.
- No skipped, disabled or weakened tests. `test.skip` only for the existing "API not running" guard on `@api` tests.
- A bug fix starts with a test that reproduces it.
- Before every push: typecheck, lint, unit, affected e2e. Then `git pull --no-rebase`. Never `--force`, never `--no-verify`.

## 9. Review checklist (Tester, every task)

1. Size limits met; at most 3 files; one commit; nothing unrelated.
2. Layers respected (no `fetch` in components, no rules in controllers).
3. Names are full and clear; no dead code, no `console.log`, no TODO without an owner question or task number.
4. No duplication of an existing component or function.
5. No `any`, unexplained `!` or `as`; unions exhaustive.
6. Contract used on both sides; no type written twice.
7. Accessibility, widths, tokens, strings, states.
8. API: guard, permission, validation, audit, tests written first, concurrency where money or seats move.
9. Tests would fail without the change.

A finding is S1 (data loss, security, money), S2 (feature broken), S3 (standard or board not met), S4 (polish). S1 to S3 block the task.

## 10. Skills

Before starting, check the skills listed in your session and use the relevant ones where they exist (for example code review, architecture, testing strategy, simplify, security review). Skills advise; this file and the Tech Lead decide.
