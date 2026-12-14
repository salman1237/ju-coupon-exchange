# Progress Log

Read this first at the start of every session. Newest entry on top.

---

## 2026-12-14 — Harness setup

**Done:**
- Read the harness-engineering reference PDF (`Day 1 Session 2 Mohibul_Alam.pdf`)
  and built the harness per its structure: `CLAUDE.md` (map + hard constraints +
  topic-doc pointers), `docs/` (Architecture, Rules, Technical_Requirements,
  Functional_Requirements, Non_Functional_Requirements), `feature_list.json`
  (18 items, F00–F17, all `not_started`), this progress log, `DECISIONS.md`,
  `.claude/settings.json` (permissions), `.claude/hooks/` (guardrail hook),
  `init.sh`, `Makefile`.
- No app code written yet — per instructions, harness comes first.
- `git init` done. No commits yet (waiting for explicit go-ahead before first
  commit, and the harness itself isn't committed yet either).

**State:** Harness complete, not yet reviewed/approved by user. Waiting for "go".

**Next step (once approved):**
1. F00 — scaffold npm workspaces (client/server), docker-compose, .env.example,
   Makefile targets made real, init.sh made real, one health-check route +
   passing test on each side. This is the harness's own "Initialize" step
   (runnable env + one passing test + first commit).
2. F01 — the one-time JU halls/departments scraper (needs live fetch from
   https://juniv.edu; do not fabricate names).
3. Then proceed through `feature_list.json` in order, WIP = 1.

**Open questions / blockers:** none yet.
