# Functional Requirements

Read when: building or changing a feature. Each FR below maps to one or more
items in `feature_list.json` (same ID prefix, e.g. FR-03 → F03, F03b, ...).

## Reference data & admin foundations
- FR-01 Scrape current halls (name EN/BN, gender) and departments/institutes
  from https://juniv.edu into seed JSON with source URL + fetch date.
- FR-02 Prisma schema + migration for Hall, Department, Event, Entry, AdminUser,
  AuditLog.
- FR-03 Seed script loads halls.json/departments.json + creates one sample
  active Event.
- FR-04 Admin: secure login (bcrypt + JWT in httpOnly cookie), rate-limited.
- FR-05 Admin: Events CRUD (name, description, feast date, status
  draft/active/closed) — fully dynamic, nothing hardcoded.
- FR-06 Admin: Halls & Departments management (add/edit/disable).
- FR-07 Admin: audit log of admin actions (who did what, when).

## Student flows
- FR-08 Home page: list ACTIVE events only; tap opens that event's board.
- FR-09 "Post my coupon" form: event (active only), name, BD-format phone,
  batch, own hall, department, wanted hall(s) multi-select + "Any hall",
  optional note, honeypot field.
- FR-10 Wanted-hall options are filtered to the same gender as the student's own
  hall, enforced both client- and server-side.
- FR-11 On submit: student sets a 4–6 digit PIN (stored hashed); response shows
  a private manage link (random token) with a Copy button.
- FR-12 One open entry per phone number per event, enforced server-side.
- FR-13 Event board: entry cards, newest first; filters for has-hall,
  wants-hall, department, batch, name search.
- FR-14 Perfect-match highlighting: entries where entry.hasHall == me.wantsHall
  AND entry.wantsHall includes me.hasHall (requires the viewer to have
  identified "me" via their own posted entry or a lightweight client-side
  "my hall/wanted hall" picker on the board — decide and record in
  `DECISIONS.md` which UX this uses).
- FR-15 Entry card: name, batch, department, has→wants, time posted (relative),
  Call and WhatsApp buttons (`tel:`/`wa.me` links from the stored phone).
- FR-16 Mark as Sold/Exchanged via manage link OR phone+PIN challenge.
- FR-17 Sold entries greyed out and hidden from default view, with a toggle to
  show them.
- FR-18 Owner can edit their entry (via manage link or phone+PIN).
- FR-19 Owner can delete their entry (via manage link or phone+PIN).

## Admin dashboard & entries
- FR-20 Dashboard: per event — total/open/sold counts, entries-per-hall chart,
  most-wanted halls, recent activity feed.
- FR-21 Admin entries table: searchable, filterable, view/hide/delete/mark-sold,
  CSV export.

## Cross-cutting
- FR-22 Closed events are read-only everywhere on the student side (no new
  entries, no edits, no mark-sold).
- FR-23 Students never need an account; all identity is phone+PIN or
  possession of the manage link.
