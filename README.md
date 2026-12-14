# JU Coupon Exchange

A board for Jahangirnagar University students to swap residential-hall feast
coupons ("I have a coupon for Hall X, I want Hall Y") around admin-managed
festival events — post a coupon, browse/filter the board for your hall, find
a match, call or WhatsApp them directly. No student account required; an
admin panel manages events, halls, departments and moderation.

## Tech stack

- **Frontend**: React + Vite + TypeScript, Tailwind CSS, Framer Motion,
  React Router, TanStack Query
- **Backend**: Node.js + Express + TypeScript, Zod validation
- **Database**: PostgreSQL via Prisma ORM
- **Local infra**: Docker Compose (Postgres)

See [docs/Architecture.md](docs/Architecture.md) for the full module layout
and request-flow walkthrough, and [docs/Rules.md](docs/Rules.md) /
[docs/Technical_Requirements.md](docs/Technical_Requirements.md) for coding
conventions and stack details.

## Prerequisites

- Node.js 20
- Docker + Docker Compose (for local Postgres)

## Setup

```bash
./init.sh
# or: make setup
```

This starts Postgres, copies `.env.example` to `.env` if missing, installs
dependencies (npm workspaces), runs Prisma migrations, and seeds the database
(halls, departments, and one sample active event — see [Seeding](#seeding)).

## Running locally

```bash
make up
```

Runs the API (`:4000`) and the Vite dev server (`:5173`) together. Visit
`http://localhost:5173`.

## Tests & verification

```bash
make test        # server + client test suites (Vitest)
make lint         # eslint, both workspaces
make typecheck    # tsc --noEmit, both workspaces
make build        # production builds, both workspaces
make check        # all of the above
```

## Environment variables

All variables are documented in [.env.example](.env.example) — copy it to
`.env` and fill in real values for anything beyond local dev (`ADMIN_EMAIL`,
`ADMIN_PASSWORD_HASH`, `JWT_SECRET`, `DATABASE_URL`, `CORS_ORIGIN`, etc.).

## Seeding

`init.sh` seeds the database once as part of local setup. The seed script
(`server/prisma/seed.ts`) upserts halls/departments from
`server/prisma/seed-data/*.json` (scraped from the official JU site — see
[docs/Technical_Requirements.md](docs/Technical_Requirements.md)) and creates
one sample active event. It's idempotent, so re-running it is safe:

```bash
npm run prisma:seed --workspace server
```

Note: the production container does **not** auto-seed on every deploy (it
only runs `prisma migrate deploy`) — see `DECISIONS.md` for why. Seed
production manually, once, after migrations are applied.

## Admin access

Admin login is at `/admin/login`. An `AdminUser` is bootstrapped from the
`ADMIN_EMAIL` / `ADMIN_PASSWORD_HASH` environment variables on server start
(`server/src/lib/bootstrapAdmin.ts`) — it's idempotent (upserts on email), so
changing the env vars and restarting updates the admin's credentials.

To generate a bcrypt hash for `ADMIN_PASSWORD_HASH`:

```bash
npm run hash-password --workspace server -- "your-password-here"
```

Paste the output into `ADMIN_PASSWORD_HASH` in `.env` (local) or your
deployment's environment config (production), then (re)start the server.

## Project structure

See [docs/Architecture.md](docs/Architecture.md) for the full breakdown.
Short version: `client/` (React app), `server/` (Express API + Prisma
schema/migrations/seed), `docs/` (product + engineering reference),
`feature_list.json` / `claude-progress.md` / `DECISIONS.md` (development
state — see [CLAUDE.md](CLAUDE.md) if you're continuing development with an
AI coding agent, or just want the project's working conventions).

## Deployment

Deployed via Dokploy (Docker-based, GitHub-integrated auto-deploy on push to
`main`). See `server/Dockerfile` / `client/Dockerfile` and `DECISIONS.md` for
the production setup and notes from a resolved deployment incident (Alpine
OpenSSL + a seed-on-start race condition) worth reading before changing the
Dockerfiles again.
