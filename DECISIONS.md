# Decisions

Settled, non-obvious calls and why. Check here before re-litigating something.

---

### Matches endpoint is public, unauthenticated, and per-entry (not per-user)
`GET /api/entries/:id/matches` takes an entry id and returns other entries,
with no ownership proof required — same trust level as `GET /api/entries/:id`
and the board's list endpoint.
**Why:** the match definition is symmetric and derived entirely from public
fields (hasHall/wantedHalls/anyHall) already visible on the board; requiring
auth here would protect nothing the board doesn't already expose, and would
have forced either a second manageToken-bearing endpoint or reusing the
mark-sold/edit ownership plumbing for a read. "My Matches" resolves the
entry id via the existing phone+PIN `find-mine` endpoint first — that's where
the real ownership check already lives — then calls matches with the id it
got back.
**How to apply:** don't add an ownership check to `findMatches`/the matches
route later without also reconsidering whether PostCoupon's "show matches
right after posting" flow (which calls it with the id from the create
response, no PIN re-entry) should change to match.

### Match = mutual, not one-directional
A candidate only counts as a match if *both* sides' halls would satisfy the
other's want: I accept their hall (I said `anyHall`, or it's on my wishlist)
**and** they accept mine (they said `anyHall`, or my hall is on their
wishlist). Rejected a simpler one-directional version (just "do they have
what I want") because it would show people a "match" who, per their own
wishlist, wouldn't actually take your hall back — not actionable for a coupon
*swap*, which is inherently two-way.
**Why:** generalizes FR-14's perfect-match formula (which only ever had to
handle one hall on each side, via the board's "I have / I want" picker) to
entries that themselves have multiple wanted halls or `anyHall` set.
**How to apply:** if FR-14's board-level perfect-match highlighting is ever
reworked, keep both symmetric and reuse the same formula rather than
re-deriving it.

### F16 polish: no shared toast system added
Checked every page's feedback pattern (AdminEntries/AdminEvents/AdminHalls/
AdminDepartments hide/mark-sold/delete/toggle, PostCoupon/ManageEntry
success/error). All of them already give real feedback: TanStack Query
invalidation re-renders the list immediately after a mutation (visible state
change = implicit success feedback), inline field/submit errors on forms, and
PostCoupon's explicit "Copied!" button-state change. Considered adding a
shared `Toast` component/context but didn't — every existing feedback path is
already correct and consistent in *kind* (inline/visible, not silent), just
not literally a toast popup.
**Why:** the spec asks for "toasts" among other polish items, but the goal is
visible, correct feedback — not a specific widget. Adding a toast system here
would be new UI surface with no existing gap to fill, which cuts against
"don't over-engineer."
**How to apply:** if a future feature's action has NO visible feedback at
all (silent success/failure), that's the signal to add a toast — not before.

### Admin password hash generation: `server/scripts/hash-password.ts`
F17 found a real gap: `ADMIN_PASSWORD_HASH` is required for admin bootstrap
but there was no way to generate a bcryptjs-compatible hash without writing
a one-off script by hand. Added `npm run hash-password --workspace server --
"password"` (prints the hash to stdout, nothing else — never logs the
plaintext).
**Why:** operability — whoever deploys this needs a real path to set the
admin credential, not just documentation describing bcryptjs's hash format.

### Fonts: `@fontsource/inter` + `@fontsource/hind-siliguri`, self-hosted
Per docs/Technical_Requirements.md's stated preference, added as npm
dependencies (not a runtime Google Fonts `<link>`) and imported directly in
`client/src/main.tsx`. `tailwind.config.js` already defined `font-sans`
(Inter, falling back to Hind Siliguri) and `font-bn` — F16 just made sure the
actual font files are loaded so those Tailwind classes resolve to a real
typeface instead of silently falling back to system fonts.
**Why:** self-hosted avoids a runtime dependency on fonts.google.com (an
external network call on every page load) and keeps CSP/perf simpler.

---

### Entry lookup by manageToken: a dedicated `GET /api/entries/by-token/:token` route
`ManageEntry.tsx` (the `/entries/manage/:token` page) needs to fetch an
entry's current data given only the token from the URL, but the existing
`GET /api/entries/:id` takes a Prisma id, not the token.
**Why:** the manageToken is already a high-entropy bearer secret (same trust
level as the id itself once you have the id) — looking an entry up by it
carries no additional risk beyond what `GET /api/entries/:id` already has, so
a dedicated indexed `findUnique({where:{manageToken}})` route is simpler than
threading the token through a lookup-by-id round trip. Registered before
`GET /api/entries/:id` in `entries.ts` so `/by-token/:token` isn't swallowed
by the `:id` param route.

### Closed-event mutation rejection uses 409, ownership failure uses 403
Every entry-mutating endpoint (create, mark-sold, edit, delete) returns 409
when the parent event isn't `active` (consistent with create's existing 409
for this case from F09), and 403 when the manageToken/phone+pin proof doesn't
match the entry's owner.
**Why:** keeps the two failure classes distinguishable by status code alone —
409 is "this is a state/business-rule conflict, nothing wrong with who you
are," 403 is "we don't believe you own this." A client can retry/redirect
differently (403 → re-prompt for the PIN; 409 → explain the event closed).

### Phone+PIN alternate manage path never exposes the manageToken
`POST /api/events/:eventId/entries/find-mine` (body `{phone,pin}`) returns
the entry's public DTO on success, not its manageToken. `ManageEntryByPhone.tsx`
then drives mark-sold/delete by sending `{phone,pin}` directly to those
endpoints each time (not by switching to the token-based flow).
**Why:** the whole point of this alternate path is "I lost my manage link" —
handing back the manageToken here would just recreate the same durable
bearer-secret-in-the-URL risk the student is trying to avoid by not reusing
links; phone+pin re-verification per action is slightly more friction but
keeps the secret ephemeral (never stored/displayed, only ever sent and
compared server-side).
**How to apply:** this path intentionally doesn't offer editing (only
mark-sold/delete) — editing reuses PostCoupon-style multi-field forms that
weren't worth duplicating for this secondary path; a student who needs to
edit should use their manage link.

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

### Seed script runs at init.sh time, NOT on every production container start
Originally the server's Dockerfile CMD ran `prisma migrate deploy && tsx
prisma/seed.ts && node dist/index.js` on every container start, so every
Dokploy deploy (and every rolling-update replica) re-ran the seed. This caused
a real production incident: during a rolling deploy, two replicas' seed runs
raced on the sample-event's `findFirst`-then-`create` (not protected by a
unique constraint, unlike halls/departments which use a real `upsert` on
`nameEn`), producing two duplicate "Pohela Boishakh Feast 1433" events in
prod. Fixed by removing `prisma/seed.ts` from the container CMD entirely —
only `prisma migrate deploy` runs automatically now (safe: Prisma takes an
advisory lock, so concurrent replicas don't race on it). Seeding is now a
manual/one-time step: `init.sh` for local dev, or `npx prisma db seed`-style
manual run against prod when reference data needs loading.
**Why:** seeding isn't a per-deploy concern, it's a per-environment-setup
concern — running it on every container boot added a real concurrency bug for
no benefit once an environment is already seeded.
**How to apply:** if a future deploy needs to (re-)seed production (e.g. after
`juniv.edu`'s halls list changes and F01's scraper is re-run), do it as a
deliberate one-off: SSH to the VPS, `docker exec` into the running server
container, run `node server/dist/../prisma/seed.ts`-equivalent manually (or
redeploy with seed temporarily restored in CMD), not by relying on it firing
automatically.

### Production incident: Prisma engines need OpenSSL on Alpine
`node:20-alpine` has no OpenSSL installed. Prisma's schema/query engine
binaries need `libssl` to start; without it they fail with a non-JSON error
("Could not parse schema engine response"), which crashed the server
container in a loop (exit 1) in production for roughly 45 minutes across
several deploys (F02 through F14's pushes all "succeeded" at the build step
but the container crash-looped at runtime — Dokploy's deployment "done" status
only reflects the build, not runtime health, so this wasn't caught until a
manual `curl` check caught a live 502). Fixed by adding `RUN apk add --no-cache
openssl` to both Dockerfile stages.
**Why it wasn't caught sooner:** nothing in the harness's verification layers
(lint/typecheck/test/build, all local) exercises the actual Alpine runtime
image — `make check` passing locally doesn't mean the container image
actually runs.
**How to apply:** after any Dockerfile change, don't just trust Dokploy's
"done" status — curl the live health endpoint afterward. Worth adding an
actual container smoke-test step to CI eventually (not done yet — out of
scope for this fix).

### One active feature at a time (WIP = 1)
Per the harness: a feature only moves on in `feature_list.json` after its
verification command passes in-session. No parallel feature branches within a
single agent session.
**Why:** per the harness doc — overreach causes under-finish; attention split
across features means nothing passes end-to-end.

### `/admin` index route is the dashboard
`client/src/App.tsx`'s `/admin` route (child of `AdminLayout`) has an `index`
element pointing at `AdminDashboard`, rather than leaving `/admin` resolve to
nothing or redirecting to `/admin/events`.
**Why:** a bare `/admin` landing on a blank page is a bad first impression for
daily use; the dashboard is the natural "what's going on" landing page.
**How to apply:** any new top-level admin page should be added as a sibling
route + nav item, not nested under dashboard.

### Admin entries table/CSV export have their own admin-privileged routes
`POST /api/admin/entries/:id/{hide,mark-sold}` and `DELETE /api/admin/entries/:id`
are separate from the public owner-proof routes in `entries.ts`
(`POST /api/entries/:id/mark-sold`, `PATCH`, `DELETE` — manageToken/phone+pin).
**Why:** adminAuth is itself the authorization proof; routing admin actions
through the owner-proof functions would mean either faking a manageToken
server-side (fragile) or adding an admin-bypass branch into shared logic used
by untrusted public callers (bigger blast radius for a mistake). Two small,
separately-reasoned-about code paths beats one path with two trust levels.

### Dashboard aggregation: `groupBy` + a separate hall lookup, not `include`
`entriesPerHall`/`mostWantedHalls` use `prisma.entry.groupBy`/
`prisma.entryWantedHall.groupBy` then a single follow-up `hall.findMany` to
resolve names, rather than `include`-ing hall data per row and aggregating in
JS.
**Why:** `groupBy` does the counting in Postgres instead of pulling every
entry row into Node to count client-side — fine at this app's scale either
way, but it's the same amount of code and scales better for free.

### CSV export is hand-built, not a library
`server/src/routes/adminEntries.ts`'s `csvEscape()` is ~5 lines (quote
fields containing `,`/`"`/newline, double embedded quotes) rather than adding
a CSV-writing dependency.
**Why:** the format is simple and fixed (one admin-only export, known
columns) — a dependency buys nothing here that ~5 lines don't already cover,
per CLAUDE.md's "don't add a dependency for something this small" spirit.
