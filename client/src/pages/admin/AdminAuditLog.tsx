import { useQuery } from "@tanstack/react-query";
import { ScrollText } from "lucide-react";
import { api } from "../../lib/api";
import { Card } from "../../components/Card";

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
      <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Audit Log</h1>

      {logQuery.isLoading && <p className="text-neutral-500">Loading…</p>}
      {logQuery.isError && <p className="text-red-600">Couldn't load the audit log.</p>}
      {logQuery.data?.length === 0 && <p className="text-neutral-500">No activity yet.</p>}

      {logQuery.data && logQuery.data.length > 0 && (
        <Card className="divide-y divide-neutral-100 p-0">
          {logQuery.data.map((entry) => (
            <div key={entry.id} className="flex items-start gap-3 px-4 py-3 text-sm">
              <ScrollText className="mt-0.5 h-4 w-4 shrink-0 text-neutral-300" aria-hidden="true" />
              <div>
                <span className="font-medium text-neutral-900">{entry.adminEmail}</span>{" "}
                <span className="text-neutral-600">
                  {entry.action} {entry.entity}
                  {entry.detail ? ` — ${entry.detail}` : ""}
                </span>
                <div className="text-xs text-neutral-400">{new Date(entry.createdAt).toLocaleString()}</div>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
