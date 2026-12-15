import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Clock,
  GraduationCap,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserCog,
} from "lucide-react";
import { api } from "../lib/api";
import { useDebounce } from "../hooks/useDebounce";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { Card } from "../components/Card";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import { Skeleton } from "../components/Skeleton";
import { PageTransition } from "../components/PageTransition";
import { FIELD_CLASS, FIELD_LABEL_CLASS } from "../components/fieldStyles";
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
  // Local numbers are stored as 01XXXXXXXXX; the Bangladesh country code is
  // 880, so dropping the leading 0 and prepending "880" (not "88") gives the
  // correct E.164-style digits wa.me expects.
  const digits = phone.replace(/^0/, "");
  return `https://wa.me/880${digits}`;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function EntrySkeleton() {
  return (
    <div className="rounded-2xl border border-neutral-200/70 bg-white p-4 shadow-card">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="mt-2 h-4 w-2/3" />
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
    <PageTransition>
      <main className="min-h-screen px-4 pb-32 pt-8">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-sm font-medium text-neutral-500 transition hover:text-brand-700"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All events
            </Link>
            <Link
              to={`/events/${eventId}/manage`}
              className="inline-flex items-center gap-1 text-sm font-medium text-neutral-500 transition hover:text-brand-700"
            >
              <UserCog className="h-4 w-4" aria-hidden="true" />
              Manage my entry
            </Link>
          </div>
          <h1 className="font-bn mt-3 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            {event?.name ?? "Coupon board"}
          </h1>

          <Card className="mt-5 border-brand-200 bg-brand-50/60 p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-800">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Find your perfect match
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div>
                <label className="sr-only" htmlFor="me-has-hall">
                  I have
                </label>
                <select
                  id="me-has-hall"
                  value={meHasHallId}
                  onChange={(e) => setMeHasHallId(e.target.value)}
                  className={`${FIELD_CLASS} bg-white`}
                >
                  <option value="">I have…</option>
                  {hallsQuery.data?.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="sr-only" htmlFor="me-wants-hall">
                  I want
                </label>
                <select
                  id="me-wants-hall"
                  value={meWantsHallId}
                  onChange={(e) => setMeWantsHallId(e.target.value)}
                  className={`${FIELD_CLASS} bg-white`}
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
          </Card>

          <Card className="mt-4 p-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div>
                <label className={FIELD_LABEL_CLASS} htmlFor="filter-has-hall">
                  <Building2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Has hall
                </label>
                <select id="filter-has-hall" value={hasHallId} onChange={(e) => setHasHallId(e.target.value)} className={FIELD_CLASS}>
                  <option value="">Any</option>
                  {hallsQuery.data?.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={FIELD_LABEL_CLASS} htmlFor="filter-wants-hall">
                  <Building2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Wants hall
                </label>
                <select id="filter-wants-hall" value={wantsHallId} onChange={(e) => setWantsHallId(e.target.value)} className={FIELD_CLASS}>
                  <option value="">Any</option>
                  {hallsQuery.data?.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={FIELD_LABEL_CLASS} htmlFor="filter-department">
                  <GraduationCap className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Department
                </label>
                <select id="filter-department" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className={FIELD_CLASS}>
                  <option value="">Any</option>
                  {departmentsQuery.data?.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={FIELD_LABEL_CLASS} htmlFor="filter-batch">
                  Batch
                </label>
                <input id="filter-batch" value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="e.g. 47" className={FIELD_CLASS} />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className={FIELD_LABEL_CLASS} htmlFor="filter-search">
                  <Search className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Search name
                </label>
                <input id="filter-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name" className={FIELD_CLASS} />
              </div>
              <label className="col-span-2 flex items-center gap-2 pt-1 text-sm text-neutral-600 sm:col-span-3">
                <input
                  type="checkbox"
                  checked={includeSold}
                  onChange={(e) => setIncludeSold(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
                />
                Show sold/exchanged entries
              </label>
            </div>
          </Card>

          <div className="mt-6 space-y-3">
            {entriesQuery.isLoading && (
              <>
                <EntrySkeleton />
                <EntrySkeleton />
              </>
            )}

            {entriesQuery.isError && (
              <Card className="px-4 py-5">
                <p className="text-red-700">Couldn't load entries.</p>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => entriesQuery.refetch()}
                  className="mt-2 -ml-2"
                >
                  Try again
                </Button>
              </Card>
            )}

            {entriesQuery.data?.length === 0 && (
              <Card className="px-6 py-10 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-neutral-300" aria-hidden="true" />
                <p className="mt-3 text-neutral-500">No coupons posted yet. Be the first!</p>
                <Link
                  to={`/events/${eventId}/post`}
                  className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white shadow-soft transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Post Coupon
                </Link>
              </Card>
            )}

            {sortedEntries.map((entry, i) => (
              <motion.div
                key={entry.id}
                initial={reducedMotion ? undefined : { opacity: 0, y: 8 }}
                animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                transition={reducedMotion ? undefined : { delay: Math.min(i, 8) * 0.04, duration: 0.2 }}
              >
                <Card
                  interactive
                  className={`overflow-hidden p-0 ${entry.status === "sold" ? "opacity-60" : ""} ${
                    entry.isPerfectMatch ? "ring-2 ring-emerald-400" : ""
                  }`}
                >
                  <div className="p-4">
                    {entry.isPerfectMatch && (
                      <Badge variant="success" icon={<Sparkles className="h-3 w-3" aria-hidden="true" />} className="mb-2.5">
                        Perfect match
                      </Badge>
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700"
                          aria-hidden="true"
                        >
                          {initials(entry.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="flex items-baseline gap-1 font-semibold text-neutral-900">
                            <span className="min-w-0 truncate">{entry.name}</span>
                            <span className="shrink-0 font-normal text-neutral-500">· Batch {entry.batch}</span>
                          </p>
                          <p className="truncate text-sm text-neutral-500">{entry.department.nameEn}</p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 pl-1 text-xs text-neutral-400">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {timeAgo(entry.createdAt)}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-start gap-2 rounded-xl bg-neutral-50 p-2.5">
                      <div className="min-w-0">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">Has</p>
                        <Badge variant="brand" className="w-full justify-center text-center">
                          {entry.hasHall.nameEn}
                        </Badge>
                      </div>
                      <ArrowRight className="mt-5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">Wants</p>
                        {entry.anyHall ? (
                          <Badge variant="neutral" className="w-full justify-center">
                            Any hall
                          </Badge>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {entry.wantedHalls.map((h) => (
                              <Badge key={h.id} variant="neutral">
                                {h.nameEn}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {entry.note && <p className="mt-2.5 text-sm italic text-neutral-500">“{entry.note}”</p>}
                  </div>
                  {entry.status !== "sold" && (
                    <div className="flex gap-2 border-t border-neutral-100 bg-neutral-50/60 p-3">
                      <Button
                        href={`tel:${entry.phone}`}
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        icon={<Phone className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Call
                      </Button>
                      <Button
                        href={whatsAppLink(entry.phone)}
                        target="_blank"
                        rel="noreferrer"
                        variant="primary"
                        size="sm"
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                        icon={<MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        WhatsApp
                      </Button>
                    </div>
                  )}
                </Card>
              </motion.div>
            ))}
          </div>
        </div>

        <motion.div
          initial={reducedMotion ? undefined : { scale: 0, opacity: 0 }}
          animate={reducedMotion ? undefined : { scale: 1, opacity: 1 }}
          transition={reducedMotion ? undefined : { type: "spring", stiffness: 300, damping: 20, delay: 0.2 }}
          whileHover={reducedMotion ? undefined : { scale: 1.04 }}
          whileTap={reducedMotion ? undefined : { scale: 0.96 }}
          className="fixed inset-x-4 bottom-6 z-20 sm:inset-x-auto sm:right-6"
        >
          <Link
            to={`/events/${eventId}/post`}
            className="flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-4 text-base font-semibold text-white shadow-glow transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            Post Coupon
          </Link>
        </motion.div>
      </main>
    </PageTransition>
  );
}
