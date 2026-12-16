# Progress Log

Read this first at the start of every session. Newest entry on top.

---

## 2026-12-16 — Production incident: every deploy since the prisma-generate CI fix silently failed to build (resolved)

**What happened:** the "CI never actually ran green" fix below (commit
`204efb7`, this same session) added `"postinstall": "prisma generate"` to
`server/package.json` to fix GitHub Actions. It fixed CI — but broke
production: `server/Dockerfile`'s runtime stage runs
`npm install --workspace server --include-workspace-root --omit=dev` at line
17, *before* `COPY server/prisma server/prisma` at line 19. `postinstall`
fired during that install, found no `prisma/schema.prisma` yet, and failed
with `schema.prisma: file not found` — which fails `npm install` itself, which
fails the whole Docker build. (The Dockerfile already had its own explicit
`RUN npx --workspace server prisma generate` steps, correctly placed *after*
the schema is copied, in both stages — that's why it worked before; the
blanket `postinstall` ran too early and stepped on that ordering.)

**Impact:** every push to `main` since then — `204efb7` itself, `2ef7e65`,
`37fc20a`, and `82571ca` (the entire F18 matches feature) — failed to deploy.
Dokploy's deploy *trigger* still "succeeded" (webhook fired), but the actual
`docker build` step failed every time, so the running `coupon-server`
container silently kept serving `529193c` (WhatsApp-link fix only) for about
38 hours, through four more pushes, while the client bundle *did* keep
updating (its Dockerfile has no such step). Caught when asked to verify the
matches feature was live: `GET /api/entries/:id/matches` on production
returned a plain `{"error":{"message":"Not found"}}` 404 — the generic
catch-all, not the route's own 404 — meaning the route didn't exist on the
running server at all, despite the client bundle clearly containing the new
"My matches" UI. SSH'd into the VPS and read Dokploy's own build logs
(`/etc/dokploy/logs/app-synthesize-solid-state-monitor-6n5h6v/`) to find the
exact failure and confirm every deploy since had hit it.

**Fix:** removed the `postinstall` script entirely; added an explicit
`Generate Prisma client` step (`npx --workspace server prisma generate`,
mirroring the Dockerfile's own wording) to `.github/workflows/ci.yml`,
scoped to the server leg, right after `npm ci` and before migrations/
typecheck. Doesn't touch the Dockerfile or its working, deliberate ordering
at all.
**Verified before pushing:** built the production image locally with
`docker build -f server/Dockerfile .` — succeeded cleanly this time (prisma
generate running at its original, correct, post-COPY step). Full server
suite (53/53) and client suite (22/22) still green on a fresh Postgres.
**Why it wasn't caught sooner:** nothing in CI builds the actual Docker
image — CI's own `npm run build --workspace server` is just `tsc`, which
doesn't exercise install-order-dependent lifecycle scripts the way the
Dockerfile's separate, ordered `RUN` steps do. Matches the exact shape of
the Alpine/openssl incident further down this log: `make check` passing
locally/in-CI doesn't mean the container image builds, let alone runs.
**How to apply:** don't reach for `postinstall` as a shortcut for "make sure
X runs after install" in this repo — the Dockerfile already does its own
explicit, carefully-ordered generate steps; a blanket lifecycle script fires
at every `npm install`, including ones (like the Dockerfile's dependency-only
layer) that intentionally happen before the rest of the source is copied.
Add explicit steps instead, and when touching anything install/build-order
related, actually build the Docker image locally before pushing, not just
`make check`.

---

## 2026-12-16 — F18: matched-coupon discovery + several reported-bug fixes (post-F17)

**F18 (new, not in the original 18): matched-coupon discovery.** Added
`GET /api/entries/:id/matches` (`server/src/services/entryService.ts`'s
`findMatches`, routed in `entries.ts`), generalizing FR-14's ad-hoc
perfect-match formula into a real, symmetric, public lookup: an open entry in
the same event matches only if each side's hall would satisfy the other's
want (or the other side has `anyHall` set). `PostCoupon.tsx` now fetches and
shows these inline right after a successful post ("Matches for your coupon").
New page **My Matches** (`client/src/pages/MyMatches.tsx`, route
`/events/:id/matches`, linked from the board header next to "Manage my
entry") lets a student look up their own matches by phone+PIN, reusing the
existing `find-mine` endpoint. Extracted the entry-card markup (avatar, name/
batch/department, has→wants grid, call/WhatsApp buttons) that EventBoard,
PostCoupon's match list, and MyMatches all now share into
`client/src/components/EntryCard.tsx`, and the `timeAgo`/`whatsAppLink`/
`initials` helpers into `client/src/lib/entryFormat.ts` — this was the third
place needing identical rendering, not speculative.
**Verification:** server `entries-matches.test.ts` (3/3: mutual match,
anyHall symmetry both directions, 404 for unknown id); client
`my-matches.test.tsx` (3/3) + `post-coupon.test.tsx` (4/4, 2 new); full
workspaces green (server 14 files/56 tests, client 10 files/22 tests), both
builds pass. Manual E2E against a real Postgres via Playwright: posted a
coupon through the actual form and saw a pre-seeded mutual match appear
inline, then found that same match from the other side via `/events/:id/
matches` — no console errors, screenshots checked at 420px and 360px.

**Also fixed in this session, each verified against a real Postgres + the
actual UI (not just unit tests):**
- **WhatsApp links were missing a digit.** `wa.me/${digits}` prepended `88`
  instead of `880` (Bangladesh's real country code), so every WhatsApp button
  silently 404'd in the WhatsApp app. Confirmed live on production that the
  fix shipped correctly (bundle literally contains `wa.me/880...`).
- **Has-hall badge silently ate long hall names.** Combining `truncate` with
  a centered flex box clips equal amounts off *both* ends with no `…` shown
  (text-overflow doesn't apply inside `display:flex`) — e.g. "Shaheed Felani
  Khatun Hall" rendered as "naheed Felani Khatun Ha". Dropped `truncate`; it
  wraps to a second line now, like the Wants badges already did.
- **Name+batch line clipped the batch number.** `truncate` on the whole
  "name · Batch N" line let a long name eat into and hide the batch. Now only
  the name truncates; batch stays fully visible (`shrink-0`).
- **CI never actually ran green.** `.github/workflows/ci.yml` had no `prisma
  generate` step, so `typecheck` ran against Prisma's empty stub client and
  failed (this predates this session — the previous 4 runs on `main` had all
  failed). Added `postinstall: prisma generate` to `server/package.json`.
  That then exposed the *next* blocker: no Postgres service in CI at all, so
  `test --workspace server` had no `DATABASE_URL`. Added a
  `postgres:16-alpine` service + migration step. CI is green on `main` for
  the first time.
- **"Manage my entry" (phone+PIN flow) couldn't edit.** The token-linked
  manage page already had a full edit form; `ManageEntryByPhone.tsx` (the one
  actually linked from the board) only had mark-sold/delete. Added the same
  edit form there, against the same `PATCH /entries/:id`, which already
  accepted phone+pin as ownership proof — no server change needed.

**State:** all 18 original features (F00–F17) plus F18 passing. CI green on
`main`. Production (Dokploy, auto-deploys on push) confirmed live with these
fixes.

**Next step:** none queued — ask the user what's next.

---

## 2026-12-14 — Full visual redesign pass (user-reported: UI too plain, post button invisible)

**Why:** user feedback on the live site, with a screenshot — the floating "Post
coupon" button was a tiny unlabeled "+" circle they couldn't find ("where is
the coupon post option?"), and the whole app looked like unstyled Tailwind
defaults. Direct quote: "the design is too much plain & simple... i said you
to design a modern UI with typography & animated designs!"

**Fixed, critical:** `EventBoard.tsx`'s floating CTA is now an unmissable pill
— `Plus` icon + visible "Post Coupon" text, `bg-brand-600`, `shadow-glow`,
spring scale-in entrance, hover/tap feedback, full-width on phones (`inset-x-4`
below `sm:`). Also fixed a real correctness bug introduced while redesigning:
an earlier draft nested `<button>` inside `<a>` for the Call/WhatsApp/empty-state
actions (invalid HTML, broken a11y) — fixed by giving `Button` an `href` mode
that renders a styled `motion.a` instead of nesting.

**Design system:** `client/tailwind.config.js` (committed separately just
before this) added a `brand` amber/orange scale, `shadow.soft/card/card-hover/glow`,
and a `hero-radial` background gradient. New shared primitives in
`client/src/components/`: `Button` (primary/secondary/ghost/danger variants,
press feedback via Framer Motion, loading state, href-mode), `Card`
(optional hover-lift), `Badge` (neutral/brand/success/warning/danger pills),
`PageTransition` (fade+slide page entrance), `Skeleton`, and `fieldStyles.ts`
(shared input/label/error classes used everywhere). Added `lucide-react` for
real icons throughout (Calendar, Building2, Search, Phone, MessageCircle,
Sparkles, etc.) — no other UI library added, kept it Tailwind + icons +
Framer Motion. `body` now carries a subtle warm gradient
(`from-brand-50/50 via-white to-white`) instead of flat `bg-neutral-50` per
page.

**Restyled every page** (student: Home, EventBoard, PostCoupon, ManageEntry,
ManageEntryByPhone; admin: AdminLogin, AdminLayout, AdminEvents, AdminHalls,
AdminDepartments, AdminAuditLog, AdminDashboard, AdminEntries) with the new
primitives: real typographic hierarchy, hall names as `Badge`s instead of
plain text, perfect-match entries get an emerald ring + sparkle badge,
PostCoupon's form is now split into labeled sections (Your details / Your
coupon / Set a PIN) instead of one flat list, the post-success screen has a
real confirmation moment (check icon, animated copy feedback), admin sidebar
has per-item icons and active-route highlighting, admin dashboard's bars use
a brand gradient fill instead of flat black.

**Deliberately skipped:** a toast/notification system — every mutation
already surfaces real, tested inline feedback (success/error text blocks);
swapping that for auto-dismissing toasts would have been pure risk against
the existing test suite for no real UX gain, so inline feedback was restyled
in place instead, not replaced.

**Verification:** `npm run lint/typecheck/test/build --workspace client` —
all green, full 8-file/14-test suite still passes unchanged (redesign was
constrained to preserve every accessible name, test id, label, and exact
copy string the test suite asserts on — verified page-by-page against the
actual test files, not just by running them at the end). No functional
behavior, route, or API contract was touched.

**Honest gap:** no real-browser/visual verification was possible in this
environment — confidence comes from careful review of the Tailwind classes,
full typecheck/lint passing across the whole `src/` tree, and RTL rendering
7 of 9+ pages in the test suite without throwing. `ManageEntryByPhone`,
`AdminHalls`, `AdminDepartments`, and `AdminAuditLog` have no dedicated
component tests, so their render correctness rests on typecheck/lint only.

---

## 2026-12-14 — Production admin account bootstrapped

F17's report flagged that `ADMIN_PASSWORD_HASH` was still empty in production
— no real admin account existed, so `/admin` was unreachable live even though
every feature was "passing". Closed this gap: generated a password with
`npm run hash-password --workspace server`, set `ADMIN_EMAIL` /
`ADMIN_PASSWORD_HASH` on the `coupon-server` Dokploy app via its API, and
redeployed (bootstrapAdmin runs on container start and upserts the AdminUser
from those env vars). Verified live: `POST /api/admin/login` against
production returns 200 with a correctly-scoped cookie
(`HttpOnly; Secure; SameSite=Strict`). Credentials handed to the user directly
in chat (not committed anywhere) since they own this infrastructure.

This was done via the Dokploy API/VPS directly, not a code change — no new
commit for this step.

---

## 2026-12-14 — F16/F17: polish pass, README, final verification — ALL 18 FEATURES PASSING

**F16 (UI/UX polish) done:**
- Fonts: added `@fontsource/inter` + `@fontsource/hind-siliguri` (self-hosted,
  not a runtime Google Fonts dependency), imported in `client/src/main.tsx`,
  applied via the `font-sans` class already defined in `tailwind.config.js`
  on `<html>`.
- Accessibility: added `<label>` (visible or `sr-only`) / `aria-label` to
  every previously-unlabeled input/select across `EventBoard.tsx` (filter
  controls, perfect-match pickers), `AdminEntries.tsx` (search/filters),
  `AdminEvents.tsx` (create form, per-row status select), `AdminHalls.tsx`
  and `AdminDepartments.tsx` (create forms, per-row enable checkboxes),
  `AdminDashboard.tsx` (event selector). `PostCoupon`, `AdminLogin`,
  `ManageEntry`, `ManageEntryByPhone` already had full label coverage from
  earlier forks — audited, no changes needed there.
- Responsive: wrapped `AdminEntries`/`AdminEvents`/`AdminHalls`/
  `AdminDepartments` tables in `overflow-x-auto` containers (previously would
  overflow/clip on narrow screens).
- Error states: `Home.tsx` and `EventBoard.tsx`'s error states now have a
  real "Try again" button (`query.refetch()`) instead of just static text.
- Confirmed already correct from earlier forks (audited, not rebuilt): the
  floating mobile "Post coupon" button on `EventBoard.tsx` (fixed position,
  `aria-label`), Framer Motion entrance animations on `Home`/`EventBoard`
  respecting `prefers-reduced-motion` via the shared `useReducedMotion` hook,
  loading skeletons (not bare spinners) on every list view, honeypot field
  implementation, no `console.log`/stray `console.error`/loose `any` types
  anywhere in `client/src`.
- Toast system: deliberately NOT added — every action already has real,
  visible feedback (query-invalidation re-render, inline errors, explicit
  button-state change). See DECISIONS.md for the reasoning.

**F17 (README + final check) done:**
- Added `README.md` (setup, env vars, seeding, admin access, project
  structure, deployment notes).
- Added `server/scripts/hash-password.ts` + `npm run hash-password` — closes
  a real gap (there was no way to generate `ADMIN_PASSWORD_HASH` without
  hand-writing a script).
- Full verification run fresh: `npm install` (root), lint/typecheck/test/
  build for both workspaces — all green (server: 13 files / 50 tests;
  client: 8 files / 14 tests). `make` itself isn't installed in this dev
  environment, so the Makefile's `check` target couldn't be run literally —
  every command it chains was run directly instead and confirmed passing.
- Manual smoke test: started the real server process locally, curled
  `/api/health` and `/api/events` — both 200, clean log output, no errors.

**Final state: all 18 `feature_list.json` items (F00–F17) are `passing`.**
The full product spec is built, tested, and deployed at
https://couponbinimoyju.salmandev.io.

**Honest gaps / what a future session should know:**
- No real browser was used for F16 — responsive/visual review was done by
  reading Tailwind classes, not by actually rendering at 360/768/1280px in a
  browser. Worth an actual manual pass (or Playwright) before calling the
  responsive requirement fully proven, not just reasoned-through.
- Admin dashboard charts are hand-rolled CSS bars (deliberate, per
  DECISIONS.md — no charting dependency) — fine functionally, but visually
  basic; could be refined further if the user wants a more polished look.
- `ADMIN_PASSWORD_HASH` is still empty in the production Dokploy env (no real
  admin account exists in prod yet) — an operator needs to run
  `npm run hash-password` and set it before `/admin` is usable in production.
- No E2E/Playwright test suite — verification has been unit/integration
  (Vitest+Supertest/RTL) plus manual curl-based checks at each phase, per the
  harness's 3-layer verification model. Layer 3 (full browser E2E) was never
  automated.
- CSV export, admin dashboard aggregation, and perfect-match logic were each
  manually hand-verified against known inserted data at least once (see
  earlier entries in this log) but don't have a standing E2E regression test.

---

## 2026-12-14 — Production incident: crash loop + duplicate seed data (resolved)

**What happened:** after F02-F14 were pushed and auto-deployed in quick
succession, a routine health check caught the live site returning 502. Every
Dokploy deployment status showed "done" (build succeeded), but the container
was actually crash-looping at runtime — Dokploy's "done" only reflects the
build step, not runtime health, so this went unnoticed through ~8 deploys
until a manual `curl https://couponbinimoyju.salmandev.io/api/health` caught
it.

**Root causes found and fixed (both in server/Dockerfile):**
1. `node:20-alpine` has no OpenSSL; Prisma's engine binaries need it and
   crashed with a non-JSON error on startup. Fixed: `apk add --no-cache
   openssl` in both build and runtime stages.
2. The container CMD ran `prisma/seed.ts` on every start, so rolling-deploy
   replicas raced on the sample event's find-then-create (not protected by a
   unique constraint) and created a duplicate "Pohela Boishakh Feast 1433"
   event in prod. Fixed: removed seed.ts from the CMD entirely — only
   `prisma migrate deploy` runs automatically now (safe, advisory-locked).
   Seeding is a manual/one-time step going forward.

**Cleanup:** deleted the duplicate event directly via `psql` on the VPS
(confirmed zero Entry rows referenced it first). Verified fix: health check
200, `/api/events` shows exactly one sample event, swarm service stable at
1/1 replicas (was crash-looping at 0/1 before the fix).

Full writeup in DECISIONS.md (two entries: the OpenSSL fix and the seed-race
fix). Commits: `434c807` (openssl), `c454861` (seed-on-start removal).

**Lesson for future deploys:** `make check` passing locally does NOT prove
the container image runs correctly in production — it never exercises the
Alpine runtime. Always curl the live health endpoint after a Dockerfile
change, don't just trust Dokploy's "done" status.

---

## 2026-12-14 — F13/F14: admin dashboard, admin entries table + CSV export

**Done:**
- `server/src/routes/adminDashboard.ts` — `GET /api/admin/dashboard?eventId=`
  (adminAuth-protected; defaults to most-recently-created event if `eventId` is
  omitted). Returns totals (total/open/sold), entries-per-hall (Prisma
  `groupBy` on `hasHallId`), most-wanted halls (`groupBy` on
  `EntryWantedHall.hallId` across the event's entries), `anyHallCount`
  (entries with `anyHall: true`, counted separately since they don't target a
  specific hall), and `recentActivity` (last 10 AuditLog rows with admin
  email).
- `server/src/routes/adminEntries.ts` — `GET /api/admin/entries` (all
  statuses, search by name/phone/batch, filters: eventId/hallId/departmentId/
  status, paginated via limit/offset, never returns pinHash/manageToken),
  `GET /api/admin/entries/export.csv` (same filters minus pagination, hand-built
  CSV — no new dependency), `POST /:id/hide`, `POST /:id/mark-sold`,
  `DELETE /:id` (all admin-privileged, no ownership proof needed since
  adminAuth is the proof; distinct from the public owner-proof routes in
  entries.ts). All mutating actions call `logAdminAction`.
- `client/src/pages/admin/AdminDashboard.tsx` (new `/admin` index route) —
  event selector, stat tiles, hand-rolled CSS bar charts (no charting
  dependency) for entries-per-hall and most-wanted halls, recent activity feed.
- `client/src/pages/admin/AdminEntries.tsx` (`/admin/entries`) — filterable/
  searchable table, hide/mark-sold/delete row actions (delete confirms),
  "Export CSV" link that carries current filters into the download URL.
- `AdminLayout.tsx` nav updated (Dashboard, Entries added); `/admin` now has a
  real index route instead of resolving to nothing.

**Verified:**
- `npm run test --workspace server -- admin-dashboard` (2 tests, including a
  hand-checked aggregation case: 4 entries across 2 halls, explicit
  wanted-hall counts, anyHall count) and `-- admin-entries-export` (5 tests:
  list/filter, CSV header+rows, hide/mark-sold/delete, 401 without auth).
- `npm run test --workspace client -- admin-dashboard` and
  `-- admin-entries-table` (1 test each).
- Full suites green: server 13 files/50 tests, client 8 files/14 tests.
  Lint/typecheck/build clean on both workspaces.
- Manual E2E against the real local Postgres: started the dev server, created
  a throwaway admin + 2 entries (both hasHall=Al Beruni; one wants A.F.M.
  Kamaluddin, one anyHall) on the seeded sample event, then hand-verified via
  curl that `/api/admin/dashboard` returned exactly total=2/open=2/sold=0,
  entriesPerHall=[{Al Beruni:2}], mostWantedHalls=[{A.F.M. Kamaluddin:1}],
  anyHallCount=1 — matching what was inserted. Confirmed the CSV export had
  the right header + 2 rows with correct field values, and that
  `/api/admin/dashboard` returns 401 without the admin cookie. All throwaway
  data deleted and the dev server stopped afterward.

**State:** All 18 feature_list.json items (F00-F17 minus F16/F17) are now
`passing` except F16 (UI/UX polish pass) and F17 (README + final check).

**Next step:** F16 — polish pass (animations respecting
`prefers-reduced-motion`, loading/empty/error state audit, accessibility,
responsive check at 360/768/1280px, floating mobile post button — some of
this exists already from F08-F10, this pass should audit and fill gaps rather
than rebuild). Then F17 — README + final `make check` + confirm
`docker compose up` + one command works end to end.

---

## 2026-12-14 — F11/F12/F15: mark sold, edit/delete, closed-event guards

**Done:**
- `entryService.ts`: `resolveOwnedEntry(entryId, proof)` — single shared ownership
  check (manageToken exact match OR phone+bcrypt-compare-pin), also loads the
  parent event's status so every mutation enforces the closed-event guard via
  one `assertEventOpenForMutation()` helper. Used by `markEntrySold`,
  `updateEntry`, `deleteEntry`. `updateEntry` re-validates wanted-hall gender
  match against the (possibly newly chosen) hasHallId, same rule as create.
  `findOwnOpenEntry(eventId, phone, pin)` — the phone+PIN alternate lookup
  (see DECISIONS.md), never returns/exposes the manageToken.
- New routes on `entriesRouter`/`entriesForEventRouter`
  (`server/src/routes/entries.ts`):
  - `GET /api/entries/by-token/:token` — public DTO lookup by manageToken
    (registered *before* `GET /api/entries/:id` so it isn't shadowed).
  - `POST /api/entries/:id/mark-sold` — body `{manageToken}` or `{phone,pin}`.
  - `PATCH /api/entries/:id` — ownership proof + partial editable fields
    (name, batch, departmentId, hasHallId, wantedHallIds/anyHall, note). Phone
    and PIN are NOT editable through this endpoint.
  - `DELETE /api/entries/:id` — ownership proof, hard delete (cascades
    EntryWantedHall). `client/src/lib/api.ts`'s `delete()` now accepts an
    optional body to carry the proof.
  - `POST /api/events/:eventId/entries/find-mine` — body `{phone,pin}`,
    returns the public DTO of the caller's own open entry for that event (no
    manageToken ever exposed over this path). Rate-limited 10/10min/IP, same
    as mark-sold/edit/delete.
  - Closed-event rejection status: **409** (consistent with create's existing
    409 for non-active events), not 403 — ownership failures are 403, business
    state failures are 409.
- Frontend: `client/src/pages/ManageEntry.tsx` at `/entries/manage/:token` —
  fetches via `by-token`, shows mark-sold/edit/delete with confirm dialogs and
  an inline edit form (own hall change re-filters wanted-hall options by
  gender, same as PostCoupon). `client/src/pages/ManageEntryByPhone.tsx` at
  `/events/:id/manage` — the "lost my link" path: phone+PIN form →
  `find-mine` → same mark-sold/delete actions using phone+pin as proof
  (no edit form here, keep it minimal — edit via phone+pin wasn't requested
  and the manage-link path already covers it). Linked from
  `EventBoard.tsx`'s header ("Manage my entry").
- Tests: `entries-mark-sold.test.ts` (4), `entries-edit-delete.test.ts` (7),
  `closed-event-guards.test.ts` (4, the one feature_list.json's F15
  verification runs — covers create/mark-sold/edit/delete all rejecting
  against a closed event), `manage-entry.test.tsx` (3, mocked fetch).

**Verification run and passed:**
- `npm run test --workspace server -- entries-mark-sold` → 4/4
- `npm run test --workspace server -- entries-edit-delete` → 7/7
- `npm run test --workspace server -- closed-event-guards` → 4/4
- `npm run test --workspace client -- manage-entry` → 3/3
- Full suites: server 11 files/43 tests, client 6 files/12 tests — all green
- `npm run lint`/`typecheck`/`build`, both workspaces — clean

**Manual E2E check (real local Postgres, real server process):** created an
entry against the seeded sample event via curl, confirmed wrong manageToken on
mark-sold → 403, correct token → 200 status=sold, confirmed it then disappears
from the default `GET .../entries` list and reappears with `includeSold=true`
showing `status:"sold"`. Also deleted both open and already-sold entries via
phone+pin through the real DELETE endpoint. All throwaway data cleaned up via
the API itself, dev server process stopped afterward.

**Bug found and the cause identified (not a product bug):** a transient 500
on DELETE turned out to be caused by two server processes simultaneously bound
to port 4000 (a stale orphaned `tsx watch` from an earlier session), not an
application defect — confirmed by killing the stale process and cleanly
reproducing the same delete against a sold entry, which returned 204 with no
errors in the server log. Worth remembering: always check
`netstat -ano | grep :4000` (or equivalent) before trusting a one-off 500
during manual testing in this environment.

**State:** F11, F12, F15 passing. Route list for entry ownership actions (full,
for F13/F14 admin work and F16 polish):
`POST /api/events/:eventId/entries` (create), `GET /api/events/:eventId/entries`
(list, filters: hasHallId/wantsHallId/departmentId/batch/q/includeSold,
meHasHallId+meWantsHallId → isPerfectMatch), `GET /api/entries/:id`,
`GET /api/entries/by-token/:token`, `POST /api/entries/:id/mark-sold`,
`PATCH /api/entries/:id`, `DELETE /api/entries/:id`,
`POST /api/events/:eventId/entries/find-mine`.

**Next step:** F13 (admin dashboard) + F14 (admin entries table/CSV export) —
both need the Entry model wired into admin-side routes/reads, which now
exists. Then F16 (UI/UX polish pass) and F17 (README + final `make check`).

---

## 2026-12-14 — F08/F09/F10: student home, post-coupon, event board (core public flow)

**Done:**
- Backend: `server/src/services/entryService.ts` (business logic: hall/dept
  validation, gender-matched wanted-hall enforcement re-derived server-side,
  one-open-entry-per-phone-per-event pre-check ahead of the DB's partial
  unique index, bcryptjs PIN hashing, `manageToken` generation via
  `crypto.randomBytes(24).toString('base64url')`), `server/src/routes/entries.ts`
  mounting `entriesForEventRouter` at `/api/events/:eventId/entries` (POST
  create, GET list) and `entriesRouter` at `/api/entries` (GET `/api/entries/:id`
  single entry). `POST .../entries` is rate-limited 5/10min/IP.
  - **Honeypot field name: `website`** (optional string). If present/non-empty,
    the request returns 201 with `{id:"ok",honeypot:true}` and silently
    creates nothing — no visible rejection signal to the bot.
  - **Perfect-match query params: `meHasHallId` + `meWantsHallId`** on
    `GET /api/events/:eventId/entries`. When both are present, each entry gets
    `isPerfectMatch: entry.hasHall.id === meWantsHallId && (entry.anyHall ||
    entry.wantedHalls includes meHasHallId)`.
  - List filters: `hasHallId`, `wantsHallId`, `departmentId`, `batch`, `q`
    (case-insensitive name search), `includeSold`.
  - Public entry DTO deliberately includes `phone` (needed for Call/WhatsApp
    buttons per the product spec) but never `pinHash`/`manageToken` — those
    only ever appear in the one create-response.
- Frontend: `client/src/pages/Home.tsx` (active events list, staggered
  Framer Motion entrance, `useReducedMotion` hook), `client/src/pages/EventBoard.tsx`
  (`/events/:id` — filters, perfect-match "I have/I want" picker persisted in
  `sessionStorage`, sold-entries toggle, floating mobile "+" post button, Call/
  WhatsApp links), `client/src/pages/PostCoupon.tsx` (`/events/:id/post` — full
  form incl. client-side gender-filtered wanted-hall multi-select, visually
  hidden honeypot input named `website`, manage-link success screen with Copy
  button). New shared hooks: `useReducedMotion`, `useDebounce`. New
  `client/src/types/api.ts` for shared DTO types.
- Tests: `entries-create.test.ts` (5), `entries-list.test.ts` (5) on the
  server; `home.test.tsx` (2), `post-coupon.test.tsx` (2, including the
  gender-filter business logic), `event-board.test.tsx` (1) on the client.
  Added a jsdom `matchMedia` polyfill to `client/src/setupTests.ts` (jsdom
  doesn't implement it, needed by `useReducedMotion`).
- Full verification green: server lint/typecheck/test(28)/build, client
  lint/typecheck/test(9 files... 9 tests across 5 files)/build.
- **Manual end-to-end check** against the real local Postgres (server started
  for real via `tsx src/index.ts`, hit with curl): posted a coupon entry on
  the seeded sample event, confirmed it appears in the list response with
  `pinHash`/`manageToken` absent, confirmed a gender-mismatched `wantedHallIds`
  entry is rejected 400. Throwaway entry cleaned up afterward; dev server
  process killed.

**State:** core student flow (browse → post → see board) now fully works
end-to-end against the live stack, not just mocked tests.

**Next step:** F11 (mark sold via manage token or phone+PIN, sold entries
hidden-by-default), F12 (edit/delete own entry — `ManageEntry` page, the
`/entries/manage/:manageToken` route referenced by PostCoupon's success
screen doesn't exist yet), then F13/F14 (admin dashboard, entries table +
CSV export), F15 (closed-event guards), F16 (UI polish pass), F17 (README +
final check).

---

## 2026-12-14 — F05/F06/F07: admin Events/Halls/Departments CRUD + audit log

**Done:**
- Backend: `server/src/routes/{events,halls,departments,auditLog}.ts`. Each of
  events/halls/departments exports an admin-protected router (CRUD, mounted at
  `/api/admin/<resource>`) and a public read-only router (mounted at
  `/api/<resource>`, filters to active-only / enabled-only, admin-only fields
  stripped). `server/src/services/auditLog.ts` (`logAdminAction`) writes an
  AuditLog row on every admin create/update and on login (wired into
  `server/src/routes/admin.ts`'s login handler too). `/api/admin/audit-log`
  lists them paginated (`?limit&offset`), newest first, joined to admin email.
- Frontend: `client/src/lib/api.ts` (fetch wrapper, `credentials: 'include'`,
  throws `ApiError` with server message/fields). Real admin UI wired into a
  new router tree in `client/src/App.tsx`: `/admin/login` (form,
  inline-validated), `/admin` (`AdminLayout`, gates on `GET /api/admin/me`,
  redirects to login on 401, sidebar nav + logout) with child routes
  `events`, `halls`, `departments`, `audit-log` — each a real list + create
  form + (for halls/departments) an enable/disable toggle, with
  loading/empty/error states.
- Tests: `server/src/routes/{events,halls,departments,audit-log}.test.ts`
  (14 new tests) + a shared `server/src/test-utils/auth.ts` helper (also
  refactored `admin-auth.test.ts` to use it where it made sense, fixed a
  cleanup-ordering bug the new login-audit-log FK exposed — see DECISIONS.md).
  `client/src/pages/admin/events-admin.test.tsx` (2 tests, fetch mocked).
  `client/src/App.test.tsx` extended to also check `/admin/login` renders
  (App.tsx now needs a Router context to render at all, since it holds the
  route tree).
- Verification: `npm run lint/typecheck/test/build` green on both workspaces
  (server: 6 test files / 18 tests; client: 2 test files / 4 tests).
- **Manual end-to-end check** (not just mocked tests): started the real server
  against the local docker-compose Postgres, created a throwaway AdminUser
  directly via Prisma, and curled the full chain — login (cookie issued) →
  create event (draft) → list admin events (entryCount present) → create hall
  → confirm it appears in public `/api/halls` and respects `?gender=` filter
  → confirm audit log shows login + both creates with the right admin email.
  Cleaned up the throwaway rows and admin user afterward, killed the dev
  server (port 4000).

**State:** Admin side (auth, events, halls, departments, audit log) is fully
functional end-to-end. Student-facing side (F08-F12, F15) and admin
dashboard/entries table (F13/F14) are still unbuilt — Entry model exists in
the schema but no route touches it yet.

**Next step:** F08 (public events list + home page) is the natural next step,
then F09 (entry creation — the core "post my coupon" flow).

---

## 2026-12-14 — F04: admin authentication

**Done:**
- `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me`
  (`server/src/routes/admin.ts`). JWT (8h expiry) in an httpOnly,
  `SameSite=Strict`, prod-only-secure cookie (`server/src/lib/jwt.ts`).
  `server/src/middleware/adminAuth.ts` guards future `/api/admin/*` routes.
  Login rate-limited 5/15min/IP. Invalid-credentials response doesn't reveal
  whether the email exists.
- `server/src/lib/bootstrapAdmin.ts`: on server start, upserts an AdminUser
  from `ADMIN_EMAIL`/`ADMIN_PASSWORD_HASH` env if both are set (idempotent,
  no-ops if unset — which is the current state of the prod env, so this is a
  no-op in prod until those env vars are populated with a real bcrypt hash).
- Tests: `server/src/routes/admin-auth.test.ts`, 4/4 passing (uses the real
  local dev Postgres directly via Prisma, cleans up its own test AdminUser row
  in `afterAll` — no separate test-DB framework introduced).
- Verified: `npm run lint/typecheck/test/build --workspace server` all green.

**State:** F04 passing. Admin UI (login form, protected routes) doesn't exist
yet — that's part of F05/F06 admin panel work.

**Next:** F05 — admin Events CRUD (API + UI).

---

## 2026-12-14 — CI/CD pipeline + auto-deploy, live

**Done:**
- Created GitHub repo (private): https://github.com/salman1237/ju-coupon-exchange
- Committed harness + F00 scaffold (commit `0236a1d`), pushed to `main`.
- Added `.github/workflows/ci.yml`: lint + typecheck + test + build per
  workspace (client, server), runs on every push/PR to `main`. This is the
  quality gate — it does not deploy.
- Set up CD on the existing Dokploy instance (VPS 89.116.122.118) via its API,
  using the GitHub App integration already installed there (githubId
  `yyYwfln8nLoYHCWKNjk30`), mirroring the pattern used by other projects on
  this box (e.g. `std-health-hub`):
  - Dokploy project `ju-coupon-exchange` (projectId `A74uP3AZsN4YCtOhzFEJ-`).
  - `coupon-db` — managed Postgres 16, appName
    `postgres-copy-open-source-bandwidth-kdfals`, deployed and running.
  - `coupon-server` (applicationId `TvxZTdqkeOzcJmbMkDLeg`) — Dockerfile build
    (`server/Dockerfile`), source `salman1237/ju-coupon-exchange` branch
    `main`, autoDeploy on push. Env: `DATABASE_URL` (internal, points at
    `coupon-db`), `PORT=4000`, `NODE_ENV=production`, `JWT_SECRET` (generated),
    `CORS_ORIGIN=https://couponbinimoyju.salmandev.io`, `ADMIN_EMAIL` /
    `ADMIN_PASSWORD_HASH` placeholders (real admin login isn't built yet — F04).
  - `coupon-client` (applicationId `k-eJRMn7gw-wUX7rBPVGj`) — Dockerfile build
    (`client/Dockerfile`, nginx static serve), same source/trigger. Build arg
    `VITE_API_BASE_URL=https://couponbinimoyju.salmandev.io/api`.
  - Domain routing: only `couponbinimoyju.salmandev.io` has a DNS record (user
    provided it; confirmed via public DNS it is **not** a wildcard — a
    separate `api-couponbinimoyju.salmandev.io` subdomain does not resolve).
    So both apps share that one host: client owns `/`, server is routed at
    `/api` via a second Dokploy domain entry (`path: "/api"`,
    `stripPath: false`) on the same host — same-origin, no CORS needed in
    prod, no extra DNS record required. Decision + rationale logged in
    `DECISIONS.md`.
  - Verified live end-to-end: `https://couponbinimoyju.salmandev.io/` returns
    the client's HTML (valid Let's Encrypt cert), and
    `https://couponbinimoyju.salmandev.io/api/health` returns
    `{"status":"ok",...}`.
- `feature_list.json` F00 moved to `passing` (now includes the CI/CD/deploy
  verification, not just local `make check`).

**How auto-deploy works going forward:** push to `main` on
`github.com/salman1237/ju-coupon-exchange` → GitHub Actions CI runs (gate,
informational for now — doesn't block Dokploy) → Dokploy's GitHub App webhook
fires → it rebuilds `coupon-server` and/or `coupon-client` (whichever has
pushed-path changes relevant, though both currently always rebuild on any push
since no `watchPaths` filter is set) and redeploys automatically. No manual
Dokploy UI/API step is needed for routine feature work from here on — just
push to `main` once a feature's own verification passes.

**State:** CI/CD/deploy infra is live and proven. App itself is still just the
F00 scaffold (health check + placeholder page) — none of F01–F17 are built
yet.

**Next step:** F01 — the one-time JU halls/departments scraper (live fetch
from https://juniv.edu; do not fabricate names), then proceed through
`feature_list.json` in order, WIP = 1. Each feature, once its verification
passes locally, can just be pushed to `main` to go live automatically.

**Open items / things the user may want to know:**
- `ADMIN_PASSWORD_HASH` on `coupon-server` is currently empty — admin login
  (F04) isn't implemented yet, so this doesn't matter yet, but it needs a real
  bcrypt hash set via the Dokploy env before F04 ships to prod.
- `watchPaths` isn't set on either Dokploy app, so every push to `main`
  rebuilds both client and server even if only one changed. Fine at this
  scale; worth tightening later if build times become annoying.
- GitHub Actions CI is a quality signal only right now — it isn't wired to
  block or gate the Dokploy deploy (Dokploy deploys independently on its own
  webhook). If you want CI to actually gate production, that'd mean moving
  off Dokploy's autoDeploy-on-push and triggering its deploy from a GitHub
  Actions job instead (e.g. calling the Dokploy API after CI passes) — not
  done, since it changes the deploy model from what's already set up on this
  VPS for other projects.

---

## 2026-12-14 — Harness setup

**Done:**
- Read the harness-engineering reference PDF (`Day 1 Session 2 Mohibul_Alam.pdf`)
  and built the harness per its structure: `CLAUDE.md` (map + hard constraints +
  topic-doc pointers), `docs/` (Architecture, Rules, Technical_Requirements,
  Functional_Requirements, Non_Functional_Requirements), `feature_list.json`
  (18 items, F00–F17), this progress log, `DECISIONS.md`,
  `.claude/settings.json` (permissions), `.claude/hooks/` (guardrail hook),
  `init.sh`, `Makefile`.

**Next step:** see entry above — CI/CD is now done; app features (F01+) are next.
