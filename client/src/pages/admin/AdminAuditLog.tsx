import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";

type AuditLogEntry = {
  id: string;
  adminEmail: string;
  action: string;
  entity: string;
  entityId: string | null;
  detail: string | null;
  createdAt: string;
};

export default function AdminAuditLog() {
  const logQuery = useQuery({
    queryKey: ["admin-audit-log"],
    queryFn: () => api.get<AuditLogEntry[]>("/admin/audit-log?limit=100"),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-neutral-900">Audit Log</h1>

      {logQuery.isLoading && <p className="text-neutral-500">Loading…</p>}
      {logQuery.isError && <p className="text-red-600">Couldn't load the audit log.</p>}
      {logQuery.data?.length === 0 && <p className="text-neutral-500">No activity yet.</p>}

      {logQuery.data && logQuery.data.length > 0 && (
        <ul className="divide-y divide-neutral-100 bg-white rounded-lg border border-neutral-200">
          {logQuery.data.map((entry) => (
            <li key={entry.id} className="px-4 py-3 text-sm">
              <span className="font-medium text-neutral-900">{entry.adminEmail}</span>{" "}
              <span className="text-neutral-600">
                {entry.action} {entry.entity}
                {entry.detail ? ` — ${entry.detail}` : ""}
              </span>
              <div className="text-xs text-neutral-400">{new Date(entry.createdAt).toLocaleString()}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
