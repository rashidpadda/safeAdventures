# Backend standards (admin API, Stage P)

Extends `docs/ENGINEERING_STANDARDS.md`; that file still applies (size, naming, TypeScript, security, testing). This one adds the API rules and wins where the two differ. Design and reasons: `docs/BACKEND_PLAN.md`.

Scope: everything under `apps/api/src/admin/`, and any other API code a Stage P task changes.

## 1. Layers

One NestJS module per domain: `apps/api/src/admin/<domain>/`.

| File                     | Does                                                                         | Must not                                             |
| ------------------------ | ---------------------------------------------------------------------------- | ---------------------------------------------------- |
| `<domain>.controller.ts` | routes, `@Can`, input pipe, HTTP status, calls one service method            | rules, Mongoose, mapping by hand                     |
| `<domain>.service.ts`    | business rules, permissions that depend on data, transactions, audit         | import Mongoose or a model, know about HTTP requests |
| `<domain>.repository.ts` | **all** MongoDB access: queries, projections, pipelines, conditional updates | decide business outcomes, return hydrated documents  |
| `<domain>.mapper.ts`     | pure functions: stored shape → shared response type                          | do I/O                                               |
| `<domain>.module.ts`     | wiring                                                                       |                                                      |

- A repository is required for every domain (this replaces the "only when shared or long" rule).
- Split a file over the size limit by use case (`cancel-order.service.ts`, `order-list.query.ts`), never into `helpers` or `utils`.
- A rule the web also needs is a pure function in `packages/shared`, tested there.
- Cross-domain writes go through the owning domain's service or repository, never through another domain's model.

Enforced by `apps/api/eslint.config.js` for `src/admin/**`: `max-lines` 250, `max-lines-per-function` 50 (blank lines and comments skipped; about 40 of logic), `no-explicit-any`, and `no-restricted-imports` for `mongoose` and `@nestjs/mongoose` outside `*.repository.ts`, `*.schema.ts`, `*.module.ts`. Specs are exempt from the size rules.

## 2. Input and output

- Every body, query and route parameter is parsed by a schema from `packages/shared` with `ZodPipe(schema)`. No class-validator DTOs in admin code.
- Every response is built by a mapper with the shared type as its return type. Never return a document or a `lean()` row. Never spread a stored object into a response.
- Arrays and strings in every request schema have a maximum. Body limit: 100 kB public, 1 MB under `/v1/admin`, 5 MB for the photo upload.
- A contract change needs the Tech Lead, and updates schema, its test, mock and screen in the same group of commits.

## 3. Authorisation

- Every admin controller is declared with `@AdminController(path)`, which applies the staff guard. Every handler has `@Can(permission)`. No `@Can` means 403.
- The guard reads the user from the database on each request: active, staff, stored role. The token's role is never used.
- Data-dependent checks (refund amount needs `refunds.issue`, prices need `pricing.write`, money fields need `reports.read`) are in the service, using `can()`.
- Every write route has a spec that calls it with a role that may not, and asserts 403 **and** that nothing changed.

## 4. Data correctness

- Money: integer minor units (fils). No floats; a percentage is rounded once, in shared code.
- A state change is one conditional update (the expected state is in the filter) or a transaction. Never read, check in code, then write.
- A transaction body may run twice: no email, Stripe or other side effect inside it.
- Records two staff can edit are saved with the `updatedAt` they were read with; the write filters on it; a mismatch is 409 `VERSION_CONFLICT`.
- Money calls to Stripe go through the refund ledger (plan, section 5). A repeated request returns the first result and moves no money.
- Every admin write records an audit entry in the same transaction: actor, action, entity, and `before`/`after` of the changed fields. No tokens, passwords or card data; guest contact fields are named, not copied.
- Days are Gulf time (`gulfDate`); timestamps are stored in UTC.

## 5. Performance

- Each list filter and sort has an index declared on its schema, named in the plan. A new filter adds its index in the same task.
- Every query is bounded: `limit`, a page, a date range, or one record's children. Page size ≤ 100.
- Project only the fields the mapper uses.
- No query inside a loop: batch with `$in`, or `$lookup` in a pipeline.
- Dashboard and report figures come from aggregation pipelines, not from loading orders into memory.
- Search text is regex-escaped and length-capped; reference search is anchored at the start.

## 6. Errors and logs

- One body for every error: `{ statusCode, code, message, fields? }` (plan, section 7), produced by the global filter.
- Services throw `DomainError(status, code)`. Codes are `UPPER_SNAKE`; refusal codes the screens word are the ones in the shared contract.
- A 500 says nothing about its cause. The stack goes to the log with the request id.
- Never log request bodies, emails, phone numbers, names or query strings.

## 7. Tests

Test first: the spec is written and seen to fail before the code.

| Level       | File                              | Against                | Proves                                          |
| ----------- | --------------------------------- | ---------------------- | ----------------------------------------------- |
| Unit        | `*.service.spec.ts`, shared tests | faked repository       | rules and every refusal                         |
| Integration | `*.repository.spec.ts`            | memory replica set     | queries, indexes, transactions, races           |
| HTTP        | `admin/e2e/<domain>.spec.ts`      | the real app           | auth, validation, status codes, audit, contract |
| Web         | existing Playwright specs         | live API (`E2E_API=1`) | the screen works on real data                   |

- Each endpoint has a contract assertion: the response `parse`s with the **strict** shared schema.
- The route-walking spec fails on an admin route without `@Can` or without a registered response schema.
- A race is tested with `Promise.all`, and asserts the end state (money, seats, audit count), not only the statuses.
- A bug: failing test first, then the fix, in one commit that says what the test reproduces.

## 8. Tester checklist (every backend task)

Run: `pnpm -r --workspace-concurrency=1 build`, `typecheck`, `lint`, `test`; for a cut-over task also the full web e2e with `E2E_API=1`.

1. Scope: at most 3 files, one commit, nothing unrelated; files ≤250 lines; names are full words.
2. Layers: no Mongoose outside repositories; no rules in controllers; responses come from mappers.
3. Input: send an extra field, a wrong type, a huge string, a bad id, a regex such as `.*(`. Each answers 400 (or safe results), never 500.
4. Auth: signed out → 401; customer → 403; each staff role against the permission map; deactivated user → refused on the next request.
5. Errors: body matches the one shape; no stack, path or database text.
6. Writes: audit entry present with before/after; a refused write leaves data and audit unchanged.
7. Races (money, seats, roles, stale `updatedAt`): two simultaneous calls give one effect.
8. Refunds: same idempotency key twice → one refund; Stripe failure → nothing recorded as refunded.
9. Lists: page past the end, `pageSize=101`, each filter and sort; `explain()` shows an index, not `COLLSCAN`.
10. Contract: the HTTP spec parses every response with the strict schema.
11. Tests fail without the change (revert the source file and run them).
12. Screen (cut-over): no "Sample data" banner; create, edit and reload keeps the data; P1/P1b specs and storefront e2e stay green; old screens of modules not yet cut over still work.

Verdict: PASS or FAIL with findings S1–S4 (ENGINEERING_STANDARDS §9). S1–S3 block.
