import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, CheckCircle2, Layers, ListChecks, Sparkles } from "lucide-react";
import { api } from "../../lib/api";
import { Card } from "../../components/Card";
import { FIELD_CLASS } from "../../components/fieldStyles";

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

function StatTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-neutral-400">
        {icon}
        <div className="text-xs font-medium uppercase tracking-wide">{label}</div>
      </div>
      <div className="mt-2 text-3xl font-bold text-neutral-900">{value}</div>
    </Card>
  );
}

function Bar({ label, count, max }: { label: string; count: number; max: number }) {
  const pct = max === 0 ? 0 : Math.round((count / max) * 100);
  return (
    <div className="flex items-center gap-3 text-sm">
      <div className="w-40 truncate text-neutral-700">{label}</div>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-neutral-100">
        <div
          className="h-2.5 rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="w-8 text-right font-medium text-neutral-600">{count}</div>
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Dashboard</h1>
        {eventsQuery.data && eventsQuery.data.length > 0 && (
          <select aria-label="Select event" value={eventId} onChange={(e) => setEventId(e.target.value)} className={`${FIELD_CLASS} w-auto`}>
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
          <p className="font-bn text-sm text-neutral-500">Showing: {data.eventName}</p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatTile icon={<Layers className="h-4 w-4" aria-hidden="true" />} label="Total entries" value={data.totals.total} />
            <StatTile icon={<ListChecks className="h-4 w-4" aria-hidden="true" />} label="Open" value={data.totals.open} />
            <StatTile icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />} label="Sold" value={data.totals.sold} />
          </div>

          <Card className="space-y-3 p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900">
              <Activity className="h-4 w-4 text-brand-600" aria-hidden="true" />
              Entries per hall
            </h2>
            {data.entriesPerHall.length === 0 && <p className="text-sm text-neutral-500">No entries yet.</p>}
            {data.entriesPerHall.map((h) => (
              <Bar key={h.hallId} label={h.nameEn} count={h.count} max={maxPerHall} />
            ))}
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-neutral-900">
              <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" />
              Most-wanted halls
            </h2>
            {data.mostWantedHalls.length === 0 && <p className="text-sm text-neutral-500">No data yet.</p>}
            {data.mostWantedHalls.map((h) => (
              <Bar key={h.hallId} label={h.nameEn} count={h.count} max={maxWanted} />
            ))}
            {typeof data.anyHallCount === "number" && data.anyHallCount > 0 && (
              <p className="text-xs text-neutral-500">
                Plus {data.anyHallCount} entr{data.anyHallCount === 1 ? "y" : "ies"} open to any hall.
              </p>
            )}
          </Card>

          <Card className="space-y-2 p-5">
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
          </Card>
        </>
      )}
    </div>
  );
}
