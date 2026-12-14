-- Enforces "one open entry per phone number per event" at the database level,
-- backing up the application-level check in entryService (see docs/Rules.md).
CREATE UNIQUE INDEX "Entry_eventId_phone_open_unique"
ON "Entry" ("eventId", "phone")
WHERE "status" = 'open';
