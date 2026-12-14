import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import { useDebounce } from "../hooks/useDebounce";
import { useReducedMotion } from "../hooks/useReducedMotion";
import type { Department, Entry, Hall, PublicEvent } from "../types/api";

const ME_STORAGE_KEY = "ju-coupon-exchange:me-hall-preference";

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function whatsAppLink(phone: string): string {
  const digits = phone.replace(/^0/, "");
  return `https://wa.me/88${digits}`;
}

function EntrySkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-neutral-200 bg-white p-4">
      <div className="h-4 w-1/3 rounded bg-neutral-200" />
      <div className="mt-2 h-4 w-2/3 rounded bg-neutral-100" />
    </div>
  );
}

export default function EventBoard() {
  const { id: eventId } = useParams<{ id: string }>();
  const reducedMotion = useReducedMotion();

  const [hasHallId, setHasHallId] = useState("");
  const [wantsHallId, setWantsHallId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [batch, setBatch] = useState("");
  const [q, setQ] = useState("");
  const [includeSold, setIncludeSold] = useState(false);
  const debouncedQ = useDebounce(q);
  const debouncedBatch = useDebounce(batch);

  const [meHasHallId, setMeHasHallId] = useState("");
  const [meWantsHallId, setMeWantsHallId] = useState("");

  useEffect(() => {
    const saved = sessionStorage.getItem(ME_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setMeHasHallId(parsed.meHasHallId ?? "");
        setMeWantsHallId(parsed.meWantsHallId ?? "");
      } catch {
        // ignore malformed storage
      }
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem(ME_STORAGE_KEY, JSON.stringify({ meHasHallId, meWantsHallId }));
  }, [meHasHallId, meWantsHallId]);

  // There's no GET /api/events/:id yet, so derive the event's name from the active-events list.
  const eventsQuery = useQuery({ queryKey: ["public-events"], queryFn: () => api.get<PublicEvent[]>("/events") });
  const event = eventsQuery.data?.find((e) => e.id === eventId);

  const hallsQuery = useQuery({ queryKey: ["halls", "all"], queryFn: () => api.get<Hall[]>("/halls") });
  const departmentsQuery = useQuery({ queryKey: ["departments"], queryFn: () => api.get<Department[]>("/departments") });

  const params = new URLSearchParams();
  if (hasHallId) params.set("hasHallId", hasHallId);
  if (wantsHallId) params.set("wantsHallId", wantsHallId);
  if (departmentId) params.set("departmentId", departmentId);
  if (debouncedBatch) params.set("batch", debouncedBatch);
  if (debouncedQ) params.set("q", debouncedQ);
  if (includeSold) params.set("includeSold", "true");
  if (meHasHallId) params.set("meHasHallId", meHasHallId);
  if (meWantsHallId) params.set("meWantsHallId", meWantsHallId);

  const entriesQuery = useQuery({
    queryKey: ["entries", eventId, params.toString()],
    queryFn: () => api.get<Entry[]>(`/events/${eventId}/entries?${params.toString()}`),
    enabled: Boolean(eventId),
  });

  const sortedEntries = useMemo(() => {
    const entries = entriesQuery.data ?? [];
    return [...entries].sort((a, b) => (b.isPerfectMatch ? 1 : 0) - (a.isPerfectMatch ? 1 : 0));
  }, [entriesQuery.data]);

  return (
    <main className="min-h-screen bg-neutral-50 px-4 pb-28 pt-8">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <Link to="/" className="text-sm text-neutral-500 hover:underline">
            &larr; All events
          </Link>
          <Link to={`/events/${eventId}/manage`} className="text-sm text-neutral-500 hover:underline">
            Manage my entry
          </Link>
        </div>
        <h1 className="mt-2 text-xl font-bold text-neutral-900">{event?.name ?? "Coupon board"}</h1>

        <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-4">
          <p className="text-sm font-medium text-blue-900">Find your perfect match</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="sr-only" htmlFor="me-has-hall">I have</label>
            <select
              id="me-has-hall"
              value={meHasHallId}
              onChange={(e) => setMeHasHallId(e.target.value)}
              className="rounded-md border border-blue-200 bg-white px-2 py-1.5 text-sm"
            >
              <option value="">I have…</option>
              {hallsQuery.data?.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.nameEn}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="me-wants-hall">I want</label>
            <select
              id="me-wants-hall"
              value={meWantsHallId}
              onChange={(e) => setMeWantsHallId(e.target.value)}
              className="rounded-md border border-blue-200 bg-white px-2 py-1.5 text-sm"
            >
              <option value="">I want…</option>
              {hallsQuery.data?.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.nameEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <label className="sr-only" htmlFor="filter-has-hall">Filter by has hall</label>
          <select id="filter-has-hall" value={hasHallId} onChange={(e) => setHasHallId(e.target.value)} className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm">
            <option value="">Has hall: any</option>
            {hallsQuery.data?.map((h) => (
              <option key={h.id} value={h.id}>
                {h.nameEn}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="filter-wants-hall">Filter by wants hall</label>
          <select id="filter-wants-hall" value={wantsHallId} onChange={(e) => setWantsHallId(e.target.value)} className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm">
            <option value="">Wants hall: any</option>
            {hallsQuery.data?.map((h) => (
              <option key={h.id} value={h.id}>
                {h.nameEn}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="filter-department">Filter by department</label>
          <select id="filter-department" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm">
            <option value="">Department: any</option>
            {departmentsQuery.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nameEn}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="filter-batch">Filter by batch</label>
          <input
            id="filter-batch"
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
            placeholder="Batch"
            className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          />
          <label className="sr-only" htmlFor="filter-search">Search by name</label>
          <input
            id="filter-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name"
            className="col-span-2 rounded-md border border-neutral-300 px-2 py-1.5 text-sm sm:col-span-1"
          />
          <label className="col-span-2 flex items-center gap-2 text-sm text-neutral-600 sm:col-span-3">
            <input type="checkbox" checked={includeSold} onChange={(e) => setIncludeSold(e.target.checked)} />
            Show sold/exchanged entries
          </label>
        </div>

        <div className="mt-6 space-y-3">
          {entriesQuery.isLoading && (
            <>
              <EntrySkeleton />
              <EntrySkeleton />
            </>
          )}

          {entriesQuery.isError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-red-700">Couldn't load entries.</p>
              <button
                type="button"
                onClick={() => entriesQuery.refetch()}
                className="mt-2 text-sm font-medium text-red-800 underline"
              >
                Try again
              </button>
            </div>
          )}

          {entriesQuery.data?.length === 0 && (
            <p className="rounded-lg border border-neutral-200 bg-white px-4 py-6 text-center text-neutral-500">
              No coupons posted yet. Be the first!
            </p>
          )}

          {sortedEntries.map((entry, i) => (
            <motion.div
              key={entry.id}
              initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={reducedMotion ? undefined : { delay: Math.min(i, 8) * 0.04, duration: 0.2 }}
              className={`rounded-xl border p-4 ${
                entry.status === "sold" ? "border-neutral-200 bg-neutral-100 opacity-60" : "border-neutral-200 bg-white"
              } ${entry.isPerfectMatch ? "ring-2 ring-green-400" : ""}`}
            >
              {entry.isPerfectMatch && (
                <span className="mb-2 inline-block rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
                  Perfect match
                </span>
              )}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-neutral-900">
                    {entry.name} <span className="font-normal text-neutral-500">· {entry.batch}</span>
                  </p>
                  <p className="text-sm text-neutral-600">{entry.department.nameEn}</p>
                  <p className="mt-1 text-sm text-neutral-800">
                    <span className="font-medium">{entry.hasHall.nameEn}</span> &rarr;{" "}
                    {entry.anyHall ? "Any hall" : entry.wantedHalls.map((h) => h.nameEn).join(", ")}
                  </p>
                  {entry.note && <p className="mt-1 text-sm italic text-neutral-500">{entry.note}</p>}
                </div>
                <span className="shrink-0 text-xs text-neutral-400">{timeAgo(entry.createdAt)}</span>
              </div>
              {entry.status !== "sold" && (
                <div className="mt-3 flex gap-2">
                  <a
                    href={`tel:${entry.phone}`}
                    className="rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white active:scale-95"
                  >
                    Call
                  </a>
                  <a
                    href={whatsAppLink(entry.phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white active:scale-95"
                  >
                    WhatsApp
                  </a>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      <Link
        to={`/events/${eventId}/post`}
        className="fixed bottom-6 right-6 flex h-14 w-14 items-center justify-center rounded-full bg-neutral-900 text-2xl text-white shadow-lg transition active:scale-95"
        aria-label="Post coupon"
      >
        +
      </Link>
    </main>
  );
}
