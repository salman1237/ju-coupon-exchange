# Rules

Read when: writing any server route, Prisma schema change, or form validation.

## Validation
- Every request body, query param, and route param that reaches a handler is
  parsed through a Zod schema. Reject (400) on failure with a field-level error
  shape the client can render inline.
- Client-side validation is UX only — it never substitutes for server-side
  validation. Duplicate the important rules (phone regex, PIN length, required
  fields) on both sides deliberately.
- Bangladesh phone format: `^01[3-9]\d{8}$` (11 digits, starts `01`, second digit
  3-9). Normalize by stripping spaces/dashes before validating/storing.
- PIN: 4–6 digits, numeric only. Hash with bcrypt (cost 10+) before storing. Never
  log it, never return it.

## Database / Prisma
- No raw SQL strings (`$queryRawUnsafe` etc.) — use Prisma's query builder or
  typed `$queryRaw` with tagged templates only if truly unavoidable, and justify
  it in `DECISIONS.md` if you do.
- Migrations are generated with `prisma migrate dev` and committed — never
  hand-edit a migration file after it's been applied anywhere.
- Soft constraints the DB should enforce where practical (unique indexes), not
  just application logic: e.g. a partial unique index approximating "one open
  entry per phone per event" where the DB supports it, backed up by an
  application-level check either way (Postgres partial unique index on
  `(eventId, phone)` where `status = 'open'` is the right primitive here).

## Secrets & tokens
- Manage token: `crypto.randomBytes(24).toString('base64url')` or similar,
  min 32 chars of entropy. Store a hash of it (not the plaintext) if you want to
  look it up safely, or store it directly if it's only ever compared via a
  constant-time check — pick one approach and document it in
  `docs/Architecture.md` once decided, don't mix both.
- JWT secret, admin credentials, DB URL: `.env` only, never committed. Document
  every var in `.env.example` with a one-line comment.

## API responses
- Never include `pinHash` or `manageToken` in any list/detail GET response.
  `manageToken` is returned exactly once, in the create-entry response body.
- Error responses: `{ error: { message, fields? } }` consistent shape, handled by
  a single Express error-handling middleware — no ad-hoc `res.status(500).send(...)`
  scattered in routes.

## Rate limiting & abuse
- `POST /entries` (create), `POST /entries/:id/mark-sold`, `POST /admin/login`:
  rate-limited per IP (e.g. `express-rate-limit`), tuned in
  `docs/Technical_Requirements.md`.
- Every public entry-creation form carries a honeypot field (hidden, must be
  empty) checked server-side before any other processing.

## Security headers / CORS
- `helmet()` on the Express app.
- CORS: explicit allow-list of the client origin(s) from env, `credentials: true`
  only for the admin cookie-bearing routes under `/api/admin`.

## Frontend conventions
- Server state (events, entries, halls, departments) lives in TanStack Query —
  no duplicate component-level fetch/useEffect data fetching.
- Local/ephemeral UI state (filters, form state, modal open) is component state
  or a tiny Zustand/Context if it needs to cross components — don't reach for a
  global store for form state.
- Every list/detail view has explicit loading (skeleton), empty, and error states
  — not just a spinner or blank screen.
- Respect `prefers-reduced-motion`: Framer Motion transitions must check/respect
  it (see `docs/Non_Functional_Requirements.md`).

## Testing
- New route → at least one Supertest test per success path and per rejected-input
  path that matters (invalid phone, wrong gender hall, duplicate open entry,
  wrong PIN).
- New non-trivial component/hook → a test only when it has logic worth asserting
  (filtering, matching highlight logic) — not a snapshot test for every
  presentational component.
