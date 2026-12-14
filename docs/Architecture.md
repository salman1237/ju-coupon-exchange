# Architecture

Read when: changing project structure, adding a new module, or changing how
client and server communicate.

## Layout

```
/
  client/                 React + Vite + TS app
    src/
      pages/              route-level components (Home, EventBoard, PostCoupon,
                           ManageEntry, Admin/*)
      components/         reusable UI (EntryCard, Filters, Toast, Skeletons, ...)
      lib/                api client (fetch wrappers), query hooks (TanStack Query)
      hooks/               small reusable hooks (useDebounce, useMediaQuery, ...)
      types/               shared-with-server DTO types (hand-kept in sync, see below)
  server/                 Express + TS API
    src/
      routes/             one file per resource (events, entries, halls,
                           departments, admin, auth)
      services/           business logic (matching, rate limiting helpers, pin
                           hashing, token generation)
      middleware/         auth guard, error handler, rate limiter, honeypot check
      lib/                prisma client singleton, zod schemas shared across routes
    prisma/
      schema.prisma
      migrations/
      seed.ts             idempotent seed: halls, departments, one sample event
      seed-data/           halls.json, departments.json (scraped once, see
                            docs/Technical_Requirements.md)
      scripts/scrape-ju-reference-data.ts   ONE-TIME scraper, not run at app runtime
  docs/                   this folder
  feature_list.json
  claude-progress.md
  DECISIONS.md
  docker-compose.yml
  init.sh
  Makefile
```

## Layering rule
`routes/` → `services/` → Prisma. Routes do request/response + validation only.
Services hold business rules (e.g. "one open entry per phone per event",
"perfect match detection", "gender-filtered wanted halls"). Routes never call
`prisma` directly for anything beyond trivial reads — put it in a service once
logic is non-trivial or reused.

## Request flow (student posts a coupon)
1. Client: `PostCoupon` form → client-side Zod schema validates shape, including
   BD phone regex and PIN length, before submit.
2. `POST /api/events/:eventId/entries` → `middleware/rateLimiter` (per-IP) →
   `middleware/honeypot` → route validates body against server Zod schema (never
   trust the client) → `entryService.create()`:
   - loads the event, 404s if not active
   - loads the hall, re-derives valid wanted-hall set server-side (same gender),
     rejects mismatched wanted halls instead of trusting the client
   - checks "one open entry per phone per event"
   - hashes the PIN (bcrypt), generates a manage token (crypto random, stored
     hashed or looked up by indexed random value — see Rules.md)
   - persists via Prisma
3. Response: entry DTO (without PIN hash) + the manage token, returned exactly
   once at creation time, never again from any GET.

## Client/server contract
No codegen; `server/src/lib/schemas.ts` (Zod) is the single source of truth for
shapes. `client/src/types/` mirrors these by hand — keep them next to each other
when editing either side so they don't drift. If this becomes painful, the next
step (not now) would be sharing a `packages/shared` workspace — don't build that
preemptively.

## Auth
Public endpoints: no auth, rate-limited, honeypot-checked.
Owner actions (edit/delete/mark-sold on an entry): either the manage token (in the
URL path, treated as a bearer secret) or phone+PIN, both resolved server-side —
never trust a client-supplied "isOwner" flag.
Admin endpoints: JWT in an httpOnly, `SameSite=Strict`, secure-in-prod cookie, set
on `/api/admin/login`, verified by `middleware/adminAuth`.
