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

### One active feature at a time (WIP = 1)
Per the harness: a feature only moves on in `feature_list.json` after its
verification command passes in-session. No parallel feature branches within a
single agent session.
**Why:** per the harness doc — overreach causes under-finish; attention split
across features means nothing passes end-to-end.
