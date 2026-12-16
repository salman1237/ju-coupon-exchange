import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { EntryStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

export class EntryServiceError extends Error {
  status: number;
  fields?: Record<string, string[]>;

  constructor(status: number, message: string, fields?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

const entrySelect = {
  id: true,
  eventId: true,
  name: true,
  batch: true,
  note: true,
  anyHall: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  phone: true,
  department: { select: { id: true, nameEn: true, nameBn: true } },
  hasHall: { select: { id: true, nameEn: true, nameBn: true, gender: true } },
  wantedHalls: { select: { hall: { select: { id: true, nameEn: true, nameBn: true, gender: true } } } },
} as const;

function toPublicDto(entry: {
  id: string;
  eventId: string;
  name: string;
  phone: string;
  batch: string;
  note: string | null;
  anyHall: boolean;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  department: { id: string; nameEn: string; nameBn: string | null };
  hasHall: { id: string; nameEn: string; nameBn: string | null; gender: string };
  wantedHalls: { hall: { id: string; nameEn: string; nameBn: string | null; gender: string } }[];
}) {
  // phone is intentionally included in the public DTO: Call/WhatsApp buttons need it,
  // and the product spec has students post it to be contacted. Never pinHash/manageToken.
  return {
    id: entry.id,
    eventId: entry.eventId,
    name: entry.name,
    phone: entry.phone,
    batch: entry.batch,
    note: entry.note,
    anyHall: entry.anyHall,
    status: entry.status,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    department: entry.department,
    hasHall: entry.hasHall,
    wantedHalls: entry.wantedHalls.map((w) => w.hall),
  };
}

export type CreateEntryInput = {
  eventId: string;
  name: string;
  phone: string;
  batch: string;
  departmentId: string;
  hasHallId: string;
  wantedHallIds: string[];
  anyHall: boolean;
  note?: string;
  pin: string;
};

export async function createEntry(input: CreateEntryInput) {
  const event = await prisma.event.findUnique({ where: { id: input.eventId } });
  if (!event) throw new EntryServiceError(404, "Event not found");
  if (event.status !== "active") throw new EntryServiceError(409, "This event is not currently accepting entries");

  const hasHall = await prisma.hall.findUnique({ where: { id: input.hasHallId } });
  if (!hasHall || !hasHall.enabled) throw new EntryServiceError(400, "Invalid hall", { hasHallId: ["Invalid hall"] });

  const department = await prisma.department.findUnique({ where: { id: input.departmentId } });
  if (!department || !department.enabled) {
    throw new EntryServiceError(400, "Invalid department", { departmentId: ["Invalid department"] });
  }

  let wantedHallIds: string[] = [];
  if (!input.anyHall) {
    if (input.wantedHallIds.length === 0) {
      throw new EntryServiceError(400, "Select at least one wanted hall or choose Any hall", {
        wantedHallIds: ["Select at least one wanted hall or choose Any hall"],
      });
    }
    const wantedHalls = await prisma.hall.findMany({ where: { id: { in: input.wantedHallIds } } });
    const validIds = new Set(wantedHalls.filter((h) => h.enabled && h.gender === hasHall.gender).map((h) => h.id));
    const invalid = input.wantedHallIds.filter((id) => !validIds.has(id));
    if (invalid.length > 0) {
      throw new EntryServiceError(400, "Wanted halls must be the same gender as your own hall", {
        wantedHallIds: ["Wanted halls must be the same gender as your own hall"],
      });
    }
    wantedHallIds = input.wantedHallIds;
  }

  const existingOpen = await prisma.entry.findFirst({
    where: { eventId: input.eventId, phone: input.phone, status: "open" },
  });
  if (existingOpen) {
    throw new EntryServiceError(409, "This phone number already has an open entry for this event");
  }

  const pinHash = await bcrypt.hash(input.pin, 10);
  const manageToken = crypto.randomBytes(24).toString("base64url");

  const entry = await prisma.entry.create({
    data: {
      eventId: input.eventId,
      name: input.name,
      phone: input.phone,
      batch: input.batch,
      departmentId: input.departmentId,
      hasHallId: input.hasHallId,
      anyHall: input.anyHall,
      note: input.note,
      pinHash,
      manageToken,
      wantedHalls: { create: wantedHallIds.map((hallId) => ({ hallId })) },
    },
    select: entrySelect,
  });

  return { ...toPublicDto(entry), manageToken };
}

export type ListEntriesInput = {
  eventId: string;
  hasHallId?: string;
  wantsHallId?: string;
  departmentId?: string;
  batch?: string;
  q?: string;
  includeSold?: boolean;
  meHasHallId?: string;
  meWantsHallId?: string;
};

export async function listEntries(input: ListEntriesInput) {
  const statusFilter: EntryStatus | { in: EntryStatus[] } = input.includeSold
    ? { in: ["open", "sold"] }
    : "open";

  const entries = await prisma.entry.findMany({
    where: {
      eventId: input.eventId,
      status: statusFilter,
      ...(input.hasHallId ? { hasHallId: input.hasHallId } : {}),
      ...(input.departmentId ? { departmentId: input.departmentId } : {}),
      ...(input.batch ? { batch: input.batch } : {}),
      ...(input.q ? { name: { contains: input.q, mode: "insensitive" } } : {}),
      ...(input.wantsHallId
        ? { OR: [{ anyHall: true }, { wantedHalls: { some: { hallId: input.wantsHallId } } }] }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    select: entrySelect,
  });

  return entries.map((entry) => {
    const dto = toPublicDto(entry);
    let isPerfectMatch = false;
    if (input.meHasHallId && input.meWantsHallId) {
      const wantsMyHall = dto.anyHall || dto.wantedHalls.some((h) => h.id === input.meHasHallId);
      isPerfectMatch = dto.hasHall.id === input.meWantsHallId && wantsMyHall;
    }
    return { ...dto, isPerfectMatch };
  });
}

export async function getEntryById(id: string) {
  const entry = await prisma.entry.findUnique({ where: { id }, select: entrySelect });
  if (!entry) return null;
  return toPublicDto(entry);
}

export async function getEntryByToken(manageToken: string) {
  const entry = await prisma.entry.findUnique({ where: { manageToken }, select: entrySelect });
  if (!entry) return null;
  return toPublicDto(entry);
}

export type OwnershipProof = { manageToken?: string; phone?: string; pin?: string };

// Resolves ownership of an entry via manageToken (bearer secret, exact match) OR
// phone+pin (bcrypt-compared against pinHash). Also loads the parent event's status
// so callers can enforce the closed-event guard (FR-22) without a second query.
async function resolveOwnedEntry(entryId: string, proof: OwnershipProof) {
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
    include: { event: { select: { status: true } } },
  });
  if (!entry) throw new EntryServiceError(404, "Entry not found");

  let owns = false;
  if (proof.manageToken) {
    owns = entry.manageToken === proof.manageToken;
  } else if (proof.phone && proof.pin) {
    owns = entry.phone === proof.phone && (await bcrypt.compare(proof.pin, entry.pinHash));
  }
  if (!owns) throw new EntryServiceError(403, "Could not verify ownership of this entry");

  return entry;
}

function assertEventOpenForMutation(eventStatus: string) {
  if (eventStatus !== "active") {
    throw new EntryServiceError(409, "This event is closed and its entries are read-only");
  }
}

export async function markEntrySold(entryId: string, proof: OwnershipProof) {
  const entry = await resolveOwnedEntry(entryId, proof);
  assertEventOpenForMutation(entry.event.status);

  const updated = await prisma.entry.update({
    where: { id: entryId },
    data: { status: "sold" },
    select: entrySelect,
  });
  return toPublicDto(updated);
}

export type UpdateEntryInput = OwnershipProof & {
  name?: string;
  batch?: string;
  departmentId?: string;
  hasHallId?: string;
  wantedHallIds?: string[];
  anyHall?: boolean;
  note?: string;
};

export async function updateEntry(entryId: string, input: UpdateEntryInput) {
  const entry = await resolveOwnedEntry(entryId, input);
  assertEventOpenForMutation(entry.event.status);

  const nextHasHallId = input.hasHallId ?? entry.hasHallId;
  const hasHall = await prisma.hall.findUnique({ where: { id: nextHasHallId } });
  if (!hasHall || !hasHall.enabled) throw new EntryServiceError(400, "Invalid hall", { hasHallId: ["Invalid hall"] });

  if (input.departmentId) {
    const department = await prisma.department.findUnique({ where: { id: input.departmentId } });
    if (!department || !department.enabled) {
      throw new EntryServiceError(400, "Invalid department", { departmentId: ["Invalid department"] });
    }
  }

  const nextAnyHall = input.anyHall ?? (input.wantedHallIds ? false : entry.anyHall);
  let nextWantedHallIds: string[] | undefined;
  if (!nextAnyHall && input.wantedHallIds) {
    if (input.wantedHallIds.length === 0) {
      throw new EntryServiceError(400, "Select at least one wanted hall or choose Any hall", {
        wantedHallIds: ["Select at least one wanted hall or choose Any hall"],
      });
    }
    const wantedHalls = await prisma.hall.findMany({ where: { id: { in: input.wantedHallIds } } });
    const validIds = new Set(wantedHalls.filter((h) => h.enabled && h.gender === hasHall.gender).map((h) => h.id));
    const invalid = input.wantedHallIds.filter((id) => !validIds.has(id));
    if (invalid.length > 0) {
      throw new EntryServiceError(400, "Wanted halls must be the same gender as your own hall", {
        wantedHallIds: ["Wanted halls must be the same gender as your own hall"],
      });
    }
    nextWantedHallIds = input.wantedHallIds;
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (nextWantedHallIds || nextAnyHall) {
      await tx.entryWantedHall.deleteMany({ where: { entryId } });
    }
    return tx.entry.update({
      where: { id: entryId },
      data: {
        name: input.name,
        batch: input.batch,
        departmentId: input.departmentId,
        hasHallId: input.hasHallId,
        anyHall: input.anyHall,
        note: input.note,
        ...(nextWantedHallIds ? { wantedHalls: { create: nextWantedHallIds.map((hallId) => ({ hallId })) } } : {}),
      },
      select: entrySelect,
    });
  });

  return toPublicDto(updated);
}

// Alternate manage path for students who lost their manage link: looks up their own OPEN
// entry for an event by phone+pin and returns the public DTO (never the manageToken) — the
// client then drives mark-sold/edit/delete using phone+pin as the ownership proof directly,
// without the manageToken ever being exposed over this path. See DECISIONS.md.
export async function findOwnOpenEntry(eventId: string, phone: string, pin: string) {
  const entry = await prisma.entry.findFirst({ where: { eventId, phone, status: "open" } });
  if (!entry || !(await bcrypt.compare(pin, entry.pinHash))) {
    throw new EntryServiceError(403, "No open entry found for that phone number and PIN");
  }
  return getEntryById(entry.id);
}

export async function deleteEntry(entryId: string, proof: OwnershipProof) {
  const entry = await resolveOwnedEntry(entryId, proof);
  assertEventOpenForMutation(entry.event.status);
  await prisma.entry.delete({ where: { id: entryId } });
}

// Generalizes FR-14's perfect-match formula (entry.hasHall == me.wantsHall AND
// entry.wantsHall includes me.hasHall) into a real, symmetric lookup: an open
// entry "matches" this one only if each side's hall would satisfy the other's
// want (or the other has anyHall set). Public — exposes nothing beyond what
// the board's entry list already shows for the same event.
export async function findMatches(entryId: string) {
  const entry = await prisma.entry.findUnique({
    where: { id: entryId },
    include: { wantedHalls: true },
  });
  if (!entry) throw new EntryServiceError(404, "Entry not found");

  const myWantedHallIds = entry.wantedHalls.map((w) => w.hallId);

  const candidates = await prisma.entry.findMany({
    where: {
      eventId: entry.eventId,
      status: "open",
      id: { not: entryId },
      // I accept the candidate's hall only if I said "any hall" or it's one I asked for.
      ...(entry.anyHall ? {} : { hasHallId: { in: myWantedHallIds } }),
    },
    select: entrySelect,
  });

  // The candidate must, in turn, accept my hall (their anyHall, or my hall is on their wishlist).
  const matches = candidates.filter(
    (c) => c.anyHall || c.wantedHalls.some((w) => w.hall.id === entry.hasHallId)
  );

  return matches.map((c) => toPublicDto(c));
}
