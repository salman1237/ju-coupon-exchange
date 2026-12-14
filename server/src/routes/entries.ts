import { Router, type Request } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { createEntry, listEntries, getEntryById, EntryServiceError } from "../services/entryService.js";

type EventParams = { eventId: string };

export const entriesForEventRouter = Router({ mergeParams: true });
export const entriesRouter = Router();

const createLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: "Too many entries posted, try again later" } },
});

const PHONE_REGEX = /^01[3-9]\d{8}$/;

// Honeypot: a field named "website" that real users never fill in (hidden on the client).
// If it's present and non-empty, we silently succeed without creating anything, rather than
// a visible rejection — gives no signal to the bot that it was caught.
const createEntrySchema = z.object({
  name: z.string().min(1),
  phone: z.string().regex(PHONE_REGEX, "Enter a valid Bangladesh phone number (01XXXXXXXXX)"),
  batch: z.string().min(1),
  departmentId: z.string().min(1),
  hasHallId: z.string().min(1),
  wantedHallIds: z.array(z.string()).optional().default([]),
  anyHall: z.boolean().optional().default(false),
  note: z.string().optional(),
  pin: z.string().regex(/^\d{4,6}$/, "PIN must be 4-6 digits"),
  website: z.string().optional(),
});

entriesForEventRouter.post("/", createLimiter, async (req: Request<EventParams>, res, next) => {
  try {
    const parsed = createEntrySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid input", fields: parsed.error.flatten().fieldErrors } });
      return;
    }

    if (parsed.data.website) {
      // Honeypot tripped: pretend success, do nothing.
      res.status(201).json({ id: "ok", honeypot: true });
      return;
    }

    const entry = await createEntry({ eventId: req.params.eventId, ...parsed.data });
    res.status(201).json(entry);
  } catch (err) {
    if (err instanceof EntryServiceError) {
      res.status(err.status).json({ error: { message: err.message, fields: err.fields } });
      return;
    }
    next(err);
  }
});

const listQuerySchema = z.object({
  hasHallId: z.string().optional(),
  wantsHallId: z.string().optional(),
  departmentId: z.string().optional(),
  batch: z.string().optional(),
  q: z.string().optional(),
  includeSold: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  meHasHallId: z.string().optional(),
  meWantsHallId: z.string().optional(),
});

entriesForEventRouter.get("/", async (req: Request<EventParams>, res, next) => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid query" } });
      return;
    }
    const entries = await listEntries({ eventId: req.params.eventId, ...parsed.data });
    res.json(entries);
  } catch (err) {
    next(err);
  }
});

entriesRouter.get("/:id", async (req, res, next) => {
  try {
    const entry = await getEntryById(req.params.id);
    if (!entry) {
      res.status(404).json({ error: { message: "Entry not found" } });
      return;
    }
    res.json(entry);
  } catch (err) {
    next(err);
  }
});
