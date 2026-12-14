# Progress Log

Read this first at the start of every session. Newest entry on top.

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
