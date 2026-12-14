# Technical Requirements

Read when: adding a dependency, touching seed/scraper data, or wiring env/config.

## Stack & versions
- Node.js 20 LTS, TypeScript 5.x (strict mode on, both workspaces).
- Frontend: React 18, Vite 5, Tailwind CSS 3, Framer Motion 11, React Router 6,
  TanStack Query 5.
- Backend: Express 4, Zod 3, Prisma 5, bcrypt, jsonwebtoken, express-rate-limit,
  helmet, cors.
- Database: PostgreSQL 16 (via `docker-compose.yml`, image `postgres:16-alpine`).
- Package manager: npm workspaces (root `package.json` with `client` and
  `server` workspaces) — simplest option for two sibling apps, avoids a third
  tool.

## Environment variables (`.env.example` must document all of these)
```
# server
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/ju_coupon_exchange
PORT=4000
JWT_SECRET=change-me
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD_HASH=       # bcrypt hash, generate with a one-off script, not plaintext
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development

# client (Vite, must be prefixed VITE_)
VITE_API_BASE_URL=http://localhost:4000/api
```

## Reference data: halls & departments (one-time scrape, NOT at runtime)
- Script: `server/prisma/scripts/scrape-ju-reference-data.ts`, run manually with
  `npm run scrape:reference-data` from `server/`. It is never imported by the
  running app and never runs in `init.sh`/`make up` — only by a human, once (and
  again only if the source site changes).
- Source: https://juniv.edu (residential halls list + departments/institutes
  list). Do not use hall names from memory/training data — several halls were
  renamed; the live site is the only source of truth.
- Output: `server/prisma/seed-data/halls.json` and
  `server/prisma/seed-data/departments.json`, each wrapped with provenance:
  ```json
  {
    "sourceUrl": "https://juniv.edu/...",
    "fetchedAt": "2026-12-14T00:00:00Z",
    "items": [ { "nameEn": "...", "nameBn": "...", "gender": "male" } ]
  }
  ```
- `departments.json` items: `{ "nameEn": "...", "nameBn": "..." }` (no gender
  field — departments aren't gendered).
- `prisma/seed.ts` reads these JSON files and upserts `Hall` / `Department` rows
  (idempotent — safe to re-run). It also creates one sample `Event` in `active`
  status for local dev.
- If the live scrape can't be completed in this session (site structure unclear,
  blocked, etc.), do not fabricate hall names — stop and flag it in
  `claude-progress.md` as blocked, with what was tried.

## Verification commands (used by `feature_list.json` and `make check`)
- Lint: `npm run lint --workspace client`, `npm run lint --workspace server`
- Typecheck: `npm run typecheck --workspace client`, `npm run typecheck --workspace server`
- Unit/integration tests: `npm run test --workspace client`, `npm run test --workspace server`
- Build: `npm run build --workspace client`, `npm run build --workspace server`
- All of the above combined: `make check`

## Local infra
- `docker-compose.yml`: single `db` service (`postgres:16-alpine`), named volume,
  healthcheck, port 5432 exposed to host for Prisma.
- `init.sh`: `docker compose up -d db` → wait for healthy → `npm install` (root,
  workspaces) → `npm run prisma:migrate --workspace server` →
  `npm run prisma:seed --workspace server` → prints next steps. Idempotent —
  safe to re-run.
- `make up`: starts db (if not running) + both dev servers (client on 5173,
  server on 4000) concurrently.

## Rate limits (tune here, reference from code, don't hardcode magic numbers
inline without a comment pointing back to this doc)
- `POST /api/events/:id/entries`: 5 requests / 10 minutes / IP.
- `POST /api/entries/:id/mark-sold` and other owner actions: 10 requests / 10
  minutes / IP.
- `POST /api/admin/login`: 5 requests / 15 minutes / IP, plus exponential
  lockout per account after repeated failures.

## Responsive breakpoints to test
360px (small phone), 768px (tablet), 1280px (desktop) — per product spec. Tailwind
defaults (`sm`/`md`/`lg`) map close enough; don't invent a custom breakpoint
scale unless a specific layout needs it.

## Fonts
Load "Hind Siliguri" (or "Noto Sans Bengali") alongside a standard English
sans-serif (e.g. Inter) via self-hosted/Google Fonts `<link>` or
`@fontsource` packages — prefer `@fontsource` for reliability without a runtime
Google Fonts dependency.
