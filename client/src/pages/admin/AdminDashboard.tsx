import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";

type AdminEventSummary = { id: string; name: string };

type DashboardData = {
  eventId: string | null;
  eventName?: string;
  totals: { total: number; open: number; sold: number };
  entriesPerHall: { hallId: string; nameEn: string; count: number }[];
  mostWantedHalls: { hallId: string; nameEn: string; count: number }[];
  anyHallCount?: number;
  recentActivity: {
    id: string;
    adminEmail: string;
    action: string;
    entity: string;
    entityId: string | null;
    createdAt: string;
  }[];
};

function Bar({ label, count, max }: { label: string; count: number; max: number }) {
  const pct = max === 0 ? 0 : Math.round((count / max) * 100);
  return (
    <div className="flex items-center gap-3 text-sm">
      <div className="w-40 truncate text-neutral-700">{label}</div>
      <div className="flex-1 bg-neutral-100 rounded-full h-3 overflow-hidden">
        <div className="bg-neutral-900 h-3 rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <div className="w-8 text-right text-neutral-500">{count}</div>
    </div>
  );
}

export default function AdminDashboard() {
  const [eventId, setEventId] = useState<string>("");

  const eventsQuery = useQuery({
    queryKey: ["admin-events"],
    queryFn: () => api.get<AdminEventSummary[]>("/admin/events"),
  });

  const dashboardQuery = useQuery({
    queryKey: ["admin-dashboard", eventId],
    queryFn: () => api.get<DashboardData>(`/admin/dashboard${eventId ? `?eventId=${eventId}` : ""}`),
  });

  const data = dashboardQuery.data;
  const maxPerHall = data ? Math.max(1, ...data.entriesPerHall.map((h) => h.count)) : 1;
  const maxWanted = data ? Math.max(1, ...data.mostWantedHalls.map((h) => h.count)) : 1;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-neutral-900">Dashboard</h1>
        {eventsQuery.data && eventsQuery.data.length > 0 && (
          <select
            aria-label="Select event"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
          >
            <option value="">Most recent event</option>
            {eventsQuery.data.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {dashboardQuery.isLoading && <p className="text-neutral-500">Loading dashboard…</p>}
      {dashboardQuery.isError && <p className="text-red-600">Couldn't load the dashboard.</p>}
      {data && !data.eventId && <p className="text-neutral-500">No events yet.</p>}

      {data && data.eventId && (
        <>
          <p className="text-sm text-neutral-500">Showing: {data.eventName}</p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg border border-neutral-200 bg-white p-4">
              <div className="text-xs text-neutral-500">Total entries</div>
              <div className="text-2xl font-semibold text-neutral-900">{data.totals.total}</div>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-white p-4">
              <div className="text-xs text-neutral-500">Open</div>
              <div className="text-2xl font-semibold text-neutral-900">{data.totals.open}</div>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-white p-4">
              <div className="text-xs text-neutral-500">Sold</div>
              <div className="text-2xl font-semibold text-neutral-900">{data.totals.sold}</div>
            </div>
          </div>

          <div className="rounded-lg border border-neutral-200 bg-white p-4 space-y-3">
            <h2 className="text-sm font-semibold text-neutral-900">Entries per hall</h2>
            {data.entriesPerHall.length === 0 && <p className="text-sm text-neutral-500">No entries yet.</p>}
            {data.entriesPerHall.map((h) => (
              <Bar key={h.hallId} label={h.nameEn} count={h.count} max={maxPerHall} />
            ))}
          </div>

          <div className="rounded-lg border border-neutral-200 bg-white p-4 space-y-3">
            <h2 className="text-sm font-semibold text-neutral-900">Most-wanted halls</h2>
            {data.mostWantedHalls.length === 0 && <p className="text-sm text-neutral-500">No data yet.</p>}
            {data.mostWantedHalls.map((h) => (
              <Bar key={h.hallId} label={h.nameEn} count={h.count} max={maxWanted} />
            ))}
            {typeof data.anyHallCount === "number" && data.anyHallCount > 0 && (
              <p className="text-xs text-neutral-500">
                Plus {data.anyHallCount} entr{data.anyHallCount === 1 ? "y" : "ies"} open to any hall.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-neutral-200 bg-white p-4 space-y-2">
            <h2 className="text-sm font-semibold text-neutral-900">Recent activity</h2>
            {data.recentActivity.length === 0 && <p className="text-sm text-neutral-500">No activity yet.</p>}
            <ul className="space-y-1">
              {data.recentActivity.map((a) => (
                <li key={a.id} className="text-sm text-neutral-600">
                  <span className="font-medium text-neutral-900">{a.adminEmail}</span> {a.action} {a.entity}
                  {a.entityId ? ` (${a.entityId.slice(0, 8)})` : ""} —{" "}
                  <span className="text-neutral-400">{new Date(a.createdAt).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
