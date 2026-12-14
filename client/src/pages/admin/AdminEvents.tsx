import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Badge } from "../../components/Badge";
import { FIELD_CLASS, FIELD_ERROR_CLASS } from "../../components/fieldStyles";

type EventStatus = "draft" | "active" | "closed";

type AdminEvent = {
  id: string;
  name: string;
  description: string | null;
  feastDate: string | null;
  status: EventStatus;
  entryCount: number;
};

const statusVariant: Record<EventStatus, "neutral" | "success" | "warning"> = {
  draft: "neutral",
  active: "success",
  closed: "warning",
};

export default function AdminEvents() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const eventsQuery = useQuery({
    queryKey: ["admin-events"],
    queryFn: () => api.get<AdminEvent[]>("/admin/events"),
  });

  const createMutation = useMutation({
    mutationFn: () => api.post<AdminEvent>("/admin/events", { name }),
    onSuccess: () => {
      setName("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["admin-events"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Something went wrong"),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: EventStatus }) =>
      api.patch<AdminEvent>(`/admin/events/${id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-events"] }),
  });

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    createMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Events</h1>

      <Card className="p-4">
        <form onSubmit={handleCreate} className="flex flex-wrap items-start gap-2">
          <div>
            <label className="sr-only" htmlFor="new-event-name">
              Event name
            </label>
            <input
              id="new-event-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Pohela Boishakh Feast 1433"
              className={`${FIELD_CLASS} w-72`}
            />
            {error && <p className={FIELD_ERROR_CLASS}>{error}</p>}
          </div>
          <Button type="submit" variant="primary" loading={createMutation.isPending} icon={<CalendarPlus className="h-4 w-4" aria-hidden="true" />}>
            {createMutation.isPending ? "Creating…" : "Create event"}
          </Button>
        </form>
      </Card>

      {eventsQuery.isLoading && <p className="text-neutral-500">Loading events…</p>}
      {eventsQuery.isError && <p className="text-red-600">Couldn't load events.</p>}
      {eventsQuery.data?.length === 0 && <p className="text-neutral-500">No events yet.</p>}

      {eventsQuery.data && eventsQuery.data.length > 0 && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-left text-neutral-500">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Entries</th>
                <th className="px-4 py-3 font-medium">Change status</th>
              </tr>
            </thead>
            <tbody>
              {eventsQuery.data.map((event) => (
                <tr key={event.id} className="border-b border-neutral-100 transition hover:bg-neutral-50/60">
                  <td className="px-4 py-3 font-medium text-neutral-900">{event.name}</td>
                  <td className="px-4 py-3">
                    <Badge variant={statusVariant[event.status]} className="capitalize">
                      {event.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">{event.entryCount}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Change status for ${event.name}`}
                      value={event.status}
                      onChange={(e) => statusMutation.mutate({ id: event.id, status: e.target.value as EventStatus })}
                      className={`${FIELD_CLASS} py-1.5`}
                    >
                      <option value="draft">draft</option>
                      <option value="active">active</option>
                      <option value="closed">closed</option>
                    </select>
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
