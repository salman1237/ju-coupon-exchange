# CLAUDE.md

## Goal
Reliable, verified work over speed. Ship a working JU Coupon Exchange board — every
flow testable on mobile and desktop, no console errors, tests and lint green — not
just code that compiles.

## Project overview
"JU Coupon Exchange" — a board where Jahangirnagar University students post/find
feast-coupon swaps between residential halls, grouped by admin-managed events.

- Frontend: React + Vite + TypeScript, Tailwind CSS, Framer Motion, React Router,
  TanStack Query. Lives in `client/`.
- Backend: Node.js + Express + TypeScript, Zod validation. Lives in `server/`.
- Database: PostgreSQL via Prisma ORM (migrations + seed). Schema in `server/prisma/`.
- Local infra: `docker-compose.yml` runs Postgres. `.env.example` documents all config.

Full product requirements: `docs/Functional_Requirements.md` and
`docs/Non_Functional_Requirements.md`. These are the source of truth for WHAT we
build — this file and `docs/` are the source of truth for HOW we work.

## Quick start
- Install + provision: `./init.sh` (or `make setup`)
- Run dev (client+server+db): `make up`
- Test: `make test`
- Full verification (lint + typecheck + test + build): `make check`

## Start of every session
1. Read `claude-progress.md` — what's done, what's in flight, what's next.
2. Read `DECISIONS.md` — settled calls, so you don't re-litigate them.
3. Run `make check`. If it's not green on a clean checkout, that's a harness defect —
   fix the harness layer before writing feature code.
4. Open `feature_list.json`, find the one feature with `"state": "active"` (there
   should be at most one — WIP = 1). If none is active, pick the next
   `"not_started"` item in order and set it to `"active"`.

## End of every session
1. Update `claude-progress.md` (what changed, current state, next step).
2. Update `DECISIONS.md` if you made a call that wasn't obvious from the spec.
3. Update `feature_list.json` — move the feature to `"passing"` only if its
   `verification` command actually passed, otherwise leave it `"active"` or set
   `"blocked"` with a one-line reason.
4. Run `make check`. Commit only verified, green work.

## Hard constraints
- Server-side validation (Zod) on every endpoint — never trust client input.
- Public APIs must never return PIN hashes or manage tokens in list/detail payloads.
- All database access goes through Prisma — no raw SQL strings, no hand-edited
  migrations.
- All mutating/auth endpoints (create entry, mark sold, admin login) are rate-limited.
- Secrets (admin credentials, JWT secret, DB URL) come from `.env`, never hardcoded.
- One open entry per phone number per event — enforced server-side, not just in UI.
- Wanted-hall options must be filtered server- AND client-side to the student's own
  hall's gender.
- Every PR-sized change must pass `make check` before being considered done.
- Never invent hall/department names from memory — they come only from
  `server/prisma/seed-data/halls.json` / `departments.json`, scraped once from
  https://juniv.edu (see `docs/Technical_Requirements.md`).
- WIP = 1: finish the active `feature_list.json` item (verification passing) before
  starting the next one.

## Topic docs (read when the task touches them)
- `docs/Architecture.md` — layout, module boundaries, request flow. Read when adding
  a new module/route group or changing how client and server talk.
- `docs/Rules.md` — coding conventions, validation, security rules. Read before
  writing any server route or Prisma schema change.
- `docs/Technical_Requirements.md` — stack versions, scraper requirements, env vars,
  verification commands. Read when adding a dependency or touching seed data.
- `docs/Functional_Requirements.md` — the numbered FR list (source for
  `feature_list.json`). Read when building or changing a feature.
- `docs/Non_Functional_Requirements.md` — performance, accessibility, animation,
  responsiveness bars. Read when something is "done" functionally but not yet
  polished/verified.

## State files
- `feature_list.json` — the task list. Each item: behavior, verification command,
  state (`not_started` / `active` / `passing` / `blocked`), evidence (commit hash).
  The agent cannot mark an item `passing` itself without the verification command
  having actually been run and shown green in this session.
- `claude-progress.md` — session log / handoff notes.
- `DECISIONS.md` — settled, non-obvious decisions and why.

## Verification layers (don't let the agent grade itself)
1. Static: `npm run lint` + `tsc --noEmit` in both `client/` and `server/`.
2. Runtime: `npm test` in both workspaces (Vitest/Jest + Supertest for API,
   Vitest/RTL for components).
3. End-to-end: manual or scripted check of the actual flow (`make up`, click through
   post → board → mark sold) before calling a feature done. For UI work, this step is
   not optional — type-checking is not feature verification.

`make check` runs layers 1–2. Layer 3 is done by hand (or Playwright later) and noted
in `claude-progress.md`.
