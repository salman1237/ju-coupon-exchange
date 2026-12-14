# Decisions

Settled, non-obvious calls and why. Check here before re-litigating something.

---

### Perfect-match UX: a standalone "I have / I want" picker on the board, not tied to a posted entry
`EventBoard.tsx` has its own "I have: [hall] — I want: [hall]" selects at the
top, independent of whether the viewer has posted an entry. The choice is
persisted in `sessionStorage` (key `ju-coupon-exchange:me-hall-preference`)
and sent as `meHasHallId`/`meWantsHallId` query params to
`GET /api/events/:eventId/entries`, which the server uses to compute each
entry's `isPerfectMatch` flag.
**Why:** per FR-14, a visitor browsing the board may not have posted an entry
yet (or ever) but still wants to see who matches them — tying the match
calculation to "your own posted entry" would mean browsers-only users get no
highlighting at all. `sessionStorage` (not `localStorage`) because the
preference is relevant for one visit/session, not a long-term account-like
setting the student has none of.
**How to apply:** if a future feature adds "my entry" lookup via the manage
token (F12), consider auto-filling this picker from that entry's hasHall as a
convenience — but the standalone picker should stay as the default/fallback.

### Honeypot field: `website`, silent no-op on trip
`POST /api/events/:eventId/entries` accepts an optional `website` field.
Client renders it visually hidden (off-screen positioning + `aria-hidden` +
`tabIndex={-1}`, not `display:none`) so it stays in the tab/DOM flow a naive
scraper fills in. If non-empty server-side, the request returns `201
{id:"ok",honeypot:true}` — a fake success — rather than a 400/403, and nothing
is written to the database.
**Why:** rejecting visibly teaches unsophisticated bots to look for the
honeypot and avoid it; a fake success gives no signal either way, while costing
nothing (no DB write happens). `display:none` alone is avoided because some
spam bots specifically skip fields hidden that way; off-screen positioning is
less commonly special-cased.
**How to apply:** any other public create endpoint added later (there currently
aren't any besides entry creation) should reuse the same `website` field name
and silent-success pattern for consistency, not invent a new honeypot scheme.

### WhatsApp link format: `https://wa.me/88<local-number-without-leading-0>`
`EventBoard.tsx`'s `whatsAppLink()` strips the entry phone's leading `0` and
prefixes Bangladesh's country code `88` (not `+88` — `wa.me` doesn't want the
plus sign).
**Why:** `wa.me` links require the full international number with no leading
zero and no `+`; Bangladesh numbers are always stored/validated in the local
`01XXXXXXXXX` format (see docs/Rules.md's phone regex), so the conversion is
always just "drop the 0, prepend 88".

### Audit log pagination: offset-based, not cursor-based
`GET /api/admin/audit-log` takes `?limit&offset` (default 50/0, max limit 200).
**Why:** admin-only, low-volume, low-concurrency read; offset pagination is
the simplest correct option and the UI doesn't need stable-cursor guarantees
under concurrent writes. Revisit if the audit log grows large enough that
offset pagination's performance (or page-drift under heavy concurrent writes)
becomes a real problem — switch to a `createdAt`+`id` cursor then.

### Test cleanup must delete AuditLog rows before deleting the AdminUser
Every test file that creates a throwaway AdminUser (directly or via
`test-utils/auth.ts`'s `createTestAdminSession`) now also logs an AuditLog row
on login (FK `AuditLog.adminId -> AdminUser.id`, no cascade). Deleting the
AdminUser first throws a foreign-key violation.
**Why:** this bit us when F05-F07 added login-logging to `admin.ts` — the
pre-existing `admin-auth.test.ts` cleanup broke because it predated the audit
log. Fixed centrally in `test-utils/auth.ts`'s `deleteTestAdmin` (deletes the
admin's AuditLog rows first) and copied the same fix into `admin-auth.test.ts`
directly (it doesn't use the shared helper for its own admin).
**How to apply:** any new test's cleanup that deletes an AdminUser must either
use `deleteTestAdmin` from `test-utils/auth.ts`, or replicate its
delete-AuditLog-then-AdminUser order.

### Admin UI auth-gating: client-side check via GET /api/admin/me, not route guards in Express
`AdminLayout` (client) calls `GET /api/admin/me` on mount via TanStack Query
and redirects to `/admin/login` on a 401; it doesn't pre-render anything
admin-only before that resolves (shows a loading state instead).
**Why:** the actual security boundary is server-side (`adminAuth` middleware
on every `/api/admin/*` route) — the client-side check is UX only (avoid
flashing protected UI / redirect promptly), same split as other
client/server validation in this project (see docs/Rules.md).

### Server tests hit the real local dev Postgres, no separate test-DB framework
`admin-auth.test.ts` uses the Prisma client against the same docker-compose
`db` the rest of local dev uses, cleaning up its own rows in `afterAll` rather
than spinning up a dedicated test database/container.
**Why:** keeps the harness simple (one DB, one `docker compose up -d db`) at
this project's scale; tests are written to be self-cleaning and
collision-resistant (fixed test email, deleted after). Revisit if test data
ever collides with real dev data or test suites need to run in parallel.
**How to apply:** new route tests that touch Prisma should follow the same
pattern — create what you need, delete it in `afterAll`/`afterEach`, don't
assume a clean DB.

### Package management: npm workspaces, not a monorepo tool
Two sibling apps (client, server), no need for Turborepo/Nx overhead. Root
`package.json` with `workspaces: ["client", "server"]`.
**Why:** simplest thing that works for two packages; avoids adding a build-system
dependency the spec never asked for.

### Scraper is a standalone script, never imported at runtime
`server/prisma/scripts/scrape-ju-reference-data.ts`, run manually via
`npm run scrape:reference-data`. Output is committed JSON
(`server/prisma/seed-data/*.json`) with `sourceUrl` + `fetchedAt` provenance.
**Why:** explicit product requirement — "one-time script; must not run at app
runtime" — and it avoids a runtime dependency on an external site's HTML
structure.

### Manage token: stored directly (indexed unique column, not hashed)
Decided at F02 (schema): `Entry.manageToken` is a `String @unique` column,
generated with `crypto.randomBytes(24).toString("base64url")` (32+ chars of
entropy) at F09. Looked up directly, not hashed.
**Why:** it's a long random bearer secret functioning like a session token
(possession = authorization), not a password — hashing it would only protect
against a DB-read leak, and anyone who can read the `manageToken` column from
a DB dump can already read `phone`/`pinHash` and everything else in that row,
so the extra hashing step doesn't meaningfully raise the bar here. Keeps
lookup a single indexed equality query instead of a scan-and-compare.

### Wanted halls: join table (`EntryWantedHall`), not a scalar array column
`Entry.wantedHalls` is modeled as a many-to-many join table rather than a
Postgres array of hall IDs.
**Why:** needs a real FK to `Hall` (referential integrity, cascade delete) and
needs to support "Any hall" (`Entry.anyHall: Boolean`) as a distinct state from
an explicit multi-select — a scalar array can't express the FK relationship
or make hall-side queries ("which entries want hall X") a simple join.

### CI/CD: GitHub Actions for quality gate, Dokploy for build+deploy
GitHub repo: https://github.com/salman1237/ju-coupon-exchange (private). CI
(`.github/workflows/ci.yml`) runs lint/typecheck/test/build per workspace on
every push/PR — a quality signal, not the deploy mechanism. Actual build+deploy
is handled by Dokploy's GitHub App integration (already installed on the VPS),
configured via its API against two separate Dokploy applications (not a single
docker-compose stack):
- `coupon-server` — Dockerfile build (`server/Dockerfile`), autoDeploy on push
  to `main`, Dokploy project `ju-coupon-exchange`.
- `coupon-client` — Dockerfile build (`client/Dockerfile`, nginx static serve),
  same trigger.
- `coupon-db` — Dokploy-managed Postgres 16 service (not in docker-compose;
  docker-compose.yml is local-dev only).
**Why:** mirrors the existing pattern already in use for other projects on this
VPS (e.g. `std-health-hub`), and keeps CI (fast, cheap, PR-blocking) separate
from CD (slower, only on main, builds the real deploy artifact) rather than
reimplementing a deploy step in GitHub Actions that duplicates Dokploy's own
build pipeline.

### Single domain, path-routed — not two subdomains
Only `couponbinimoyju.salmandev.io` has a DNS record (user-provided; not a
wildcard — verified `api-couponbinimoyju.salmandev.io` does NOT resolve via
public DNS). Rather than ask for a second DNS record, the API is served from
the same host at `/api` (Traefik path routing, Dokploy domain `path: "/api"`,
`stripPath: false` so Express's own `/api/...` mounts still match) while the
client owns `/`. `VITE_API_BASE_URL=https://couponbinimoyju.salmandev.io/api`.
This also makes client↔server same-origin, so CORS is a non-issue in prod
(CORS_ORIGIN env still set correctly for direct API testing/local dev).
**Revisit if:** the user adds an `api-couponbinimoyju.salmandev.io` DNS record
later and prefers subdomain separation — just recreate the domain and flip the
build arg.

### One active feature at a time (WIP = 1)
Per the harness: a feature only moves on in `feature_list.json` after its
verification command passes in-session. No parallel feature branches within a
single agent session.
**Why:** per the harness doc — overreach causes under-finish; attention split
across features means nothing passes end-to-end.
