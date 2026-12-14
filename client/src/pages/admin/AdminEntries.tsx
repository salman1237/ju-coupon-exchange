import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";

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
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl font-semibold text-neutral-900">Entries</h1>
        <a
          href={`${BASE_URL}/admin/entries/export.csv${query}`}
          className="rounded-md bg-neutral-900 text-white px-4 py-2 text-sm font-medium"
        >
          Export CSV
        </a>
      </div>

      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="admin-entries-search">Search name, phone, or batch</label>
        <input
          id="admin-entries-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, phone, batch…"
          className="rounded-md border border-neutral-300 px-3 py-2 text-sm w-56"
        />
        <label className="sr-only" htmlFor="admin-entries-event">Filter by event</label>
        <select
          id="admin-entries-event"
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="rounded-md border border-neutral-300 px-2 py-2 text-sm"
        >
          <option value="">All events</option>
          {eventsQuery.data?.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="admin-entries-hall">Filter by hall</label>
        <select
          id="admin-entries-hall"
          value={hallId}
          onChange={(e) => setHallId(e.target.value)}
          className="rounded-md border border-neutral-300 px-2 py-2 text-sm"
        >
          <option value="">All halls</option>
          {hallsQuery.data?.map((h) => (
            <option key={h.id} value={h.id}>
              {h.nameEn}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="admin-entries-department">Filter by department</label>
        <select
          id="admin-entries-department"
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="rounded-md border border-neutral-300 px-2 py-2 text-sm"
        >
          <option value="">All departments</option>
          {deptQuery.data?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nameEn}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="admin-entries-status">Filter by status</label>
        <select
          id="admin-entries-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-md border border-neutral-300 px-2 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="sold">Sold</option>
          <option value="hidden">Hidden</option>
        </select>
      </div>

      {entriesQuery.isLoading && <p className="text-neutral-500">Loading entries…</p>}
      {entriesQuery.isError && <p className="text-red-600">Couldn't load entries.</p>}
      {entriesQuery.data?.entries.length === 0 && <p className="text-neutral-500">No entries match these filters.</p>}

      {entriesQuery.data && entriesQuery.data.entries.length > 0 && (
        <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm border-collapse">
          <thead>
            <tr className="text-left text-neutral-500 border-b border-neutral-200">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Phone</th>
              <th className="py-2 pr-4">Batch</th>
              <th className="py-2 pr-4">Department</th>
              <th className="py-2 pr-4">Has → Wants</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Actions</th>
            </tr>
          </thead>
          <tbody>
            {entriesQuery.data.entries.map((entry) => (
              <tr key={entry.id} className="border-b border-neutral-100">
                <td className="py-2 pr-4 font-medium text-neutral-900">{entry.name}</td>
                <td className="py-2 pr-4">{entry.phone}</td>
                <td className="py-2 pr-4">{entry.batch}</td>
                <td className="py-2 pr-4">{entry.department.nameEn}</td>
                <td className="py-2 pr-4">
                  {entry.hasHall.nameEn} → {entry.anyHall ? "Any hall" : entry.wantedHalls.map((h) => h.nameEn).join(", ")}
                </td>
                <td className="py-2 pr-4 capitalize">{entry.status}</td>
                <td className="py-2 pr-4 flex gap-2">
                  {entry.status !== "hidden" && (
                    <button onClick={() => hideMutation.mutate(entry.id)} className="text-neutral-600 hover:underline">
                      Hide
                    </button>
                  )}
                  {entry.status !== "sold" && (
                    <button onClick={() => soldMutation.mutate(entry.id)} className="text-neutral-600 hover:underline">
                      Mark sold
                    </button>
                  )}
                  <button onClick={() => handleDelete(entry.id)} className="text-red-600 hover:underline">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
    </div>
  );
}
