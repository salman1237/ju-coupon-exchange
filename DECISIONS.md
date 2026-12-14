# Decisions

Settled, non-obvious calls and why. Check here before re-litigating something.

---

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

### Manage token: stored as a hash, looked up by a second indexed random value — TBD at F09
Not yet decided: whether to store the token hash and do a scan, or store the
plaintext token as an indexed unique column (acceptable since it's a
high-entropy random secret, same class of risk as a session id). Default lean:
store the token directly in an indexed unique `manageToken` column (not a hash)
— it's a long random bearer secret like a session token, not a password,
so hashing buys little and complicates lookup. **Revisit at F09 and record the
final call here.**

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
