import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, EyeOff, Search, Trash2, Wallet } from "lucide-react";
import { api } from "../../lib/api";
import { Card } from "../../components/Card";
import { Badge } from "../../components/Badge";
import { FIELD_CLASS } from "../../components/fieldStyles";

type EntryStatus = "open" | "sold" | "hidden";

type AdminEntry = {
  id: string;
  eventId: string;
  name: string;
  phone: string;
  batch: string;
  status: EntryStatus;
  department: { id: string; nameEn: string };
  hasHall: { id: string; nameEn: string };
  wantedHalls: { id: string; nameEn: string }[];
  anyHall: boolean;
  createdAt: string;
};

type AdminEvent = { id: string; name: string };
type Hall = { id: string; nameEn: string };
type Department = { id: string; nameEn: string };

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

const statusVariant: Record<EntryStatus, "success" | "warning" | "neutral"> = {
  open: "success",
  sold: "warning",
  hidden: "neutral",
};

function buildQuery(params: Record<string, string>) {
  const qs = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v)));
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export default function AdminEntries() {
  const queryClient = useQueryClient();
  const [eventId, setEventId] = useState("");
  const [hallId, setHallId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");

  const filters = { eventId, hallId, departmentId, status, q };
  const query = buildQuery(filters);

  const eventsQuery = useQuery({ queryKey: ["admin-events"], queryFn: () => api.get<AdminEvent[]>("/admin/events") });
  const hallsQuery = useQuery({ queryKey: ["admin-halls"], queryFn: () => api.get<Hall[]>("/admin/halls") });
  const deptQuery = useQuery({
    queryKey: ["admin-departments"],
    queryFn: () => api.get<Department[]>("/admin/departments"),
  });

  const entriesQuery = useQuery({
    queryKey: ["admin-entries", filters],
    queryFn: () => api.get<{ entries: AdminEntry[]; total: number }>(`/admin/entries${query}`),
  });

  const hideMutation = useMutation({
    mutationFn: (id: string) => api.post(`/admin/entries/${id}/hide`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-entries"] }),
  });
  const soldMutation = useMutation({
    mutationFn: (id: string) => api.post(`/admin/entries/${id}/mark-sold`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-entries"] }),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/entries/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-entries"] }),
  });

  function handleDelete(id: string) {
    if (confirm("Delete this entry? This cannot be undone.")) {
      deleteMutation.mutate(id);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Entries</h1>
        <a
          href={`${BASE_URL}/admin/entries/export.csv${query}`}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-soft transition hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Export CSV
        </a>
      </div>

      <Card className="flex flex-wrap gap-2 p-4">
        <div className="relative">
          <label className="sr-only" htmlFor="admin-entries-search">
            Search name, phone, or batch
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
          <input
            id="admin-entries-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, phone, batch…"
            className={`${FIELD_CLASS} w-56 pl-9`}
          />
        </div>
        <label className="sr-only" htmlFor="admin-entries-event">
          Filter by event
        </label>
        <select id="admin-entries-event" value={eventId} onChange={(e) => setEventId(e.target.value)} className={`${FIELD_CLASS} w-auto`}>
          <option value="">All events</option>
          {eventsQuery.data?.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="admin-entries-hall">
          Filter by hall
        </label>
        <select id="admin-entries-hall" value={hallId} onChange={(e) => setHallId(e.target.value)} className={`${FIELD_CLASS} w-auto`}>
          <option value="">All halls</option>
          {hallsQuery.data?.map((h) => (
            <option key={h.id} value={h.id}>
              {h.nameEn}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="admin-entries-department">
          Filter by department
        </label>
        <select id="admin-entries-department" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className={`${FIELD_CLASS} w-auto`}>
          <option value="">All departments</option>
          {deptQuery.data?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nameEn}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="admin-entries-status">
          Filter by status
        </label>
        <select id="admin-entries-status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${FIELD_CLASS} w-auto`}>
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="sold">Sold</option>
          <option value="hidden">Hidden</option>
        </select>
      </Card>

      {entriesQuery.isLoading && <p className="text-neutral-500">Loading entries…</p>}
      {entriesQuery.isError && <p className="text-red-600">Couldn't load entries.</p>}
      {entriesQuery.data?.entries.length === 0 && <p className="text-neutral-500">No entries match these filters.</p>}

      {entriesQuery.data && entriesQuery.data.entries.length > 0 && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-left text-neutral-500">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 font-medium">Batch</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">Has → Wants</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {entriesQuery.data.entries.map((entry) => (
                <tr key={entry.id} className="border-b border-neutral-100 transition hover:bg-neutral-50/60">
                  <td className="px-4 py-3 font-medium text-neutral-900">{entry.name}</td>
                  <td className="px-4 py-3">{entry.phone}</td>
                  <td className="px-4 py-3">{entry.batch}</td>
                  <td className="px-4 py-3">{entry.department.nameEn}</td>
                  <td className="px-4 py-3">
                    {entry.hasHall.nameEn} → {entry.anyHall ? "Any hall" : entry.wantedHalls.map((h) => h.nameEn).join(", ")}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={statusVariant[entry.status]} className="capitalize">
                      {entry.status}
                    </Badge>
                  </td>
                  <td className="flex flex-wrap gap-3 px-4 py-3">
                    {entry.status !== "hidden" && (
                      <button
                        onClick={() => hideMutation.mutate(entry.id)}
                        className="inline-flex items-center gap-1 text-neutral-600 hover:text-brand-700 hover:underline"
                      >
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        Hide
                      </button>
                    )}
                    {entry.status !== "sold" && (
                      <button
                        onClick={() => soldMutation.mutate(entry.id)}
                        className="inline-flex items-center gap-1 text-neutral-600 hover:text-brand-700 hover:underline"
                      >
                        <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark sold
                      </button>
                    )}
                    <button onClick={() => handleDelete(entry.id)} className="inline-flex items-center gap-1 text-red-600 hover:underline">
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
