import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../../lib/api";

type EventStatus = "draft" | "active" | "closed";

type AdminEvent = {
  id: string;
  name: string;
  description: string | null;
  feastDate: string | null;
  status: EventStatus;
  entryCount: number;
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
      <h1 className="text-xl font-semibold text-neutral-900">Events</h1>

      <form onSubmit={handleCreate} className="flex flex-wrap gap-2 items-start">
        <div>
          <label className="sr-only" htmlFor="new-event-name">Event name</label>
          <input
            id="new-event-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Pohela Boishakh Feast 1433"
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm w-72"
          />
          {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
        </div>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-neutral-900 text-white px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          {createMutation.isPending ? "Creating…" : "Create event"}
        </button>
      </form>

      {eventsQuery.isLoading && <p className="text-neutral-500">Loading events…</p>}
      {eventsQuery.isError && <p className="text-red-600">Couldn't load events.</p>}
      {eventsQuery.data?.length === 0 && <p className="text-neutral-500">No events yet.</p>}

      {eventsQuery.data && eventsQuery.data.length > 0 && (
        <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm border-collapse">
          <thead>
            <tr className="text-left text-neutral-500 border-b border-neutral-200">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Entries</th>
              <th className="py-2 pr-4">Change status</th>
            </tr>
          </thead>
          <tbody>
            {eventsQuery.data.map((event) => (
              <tr key={event.id} className="border-b border-neutral-100">
                <td className="py-2 pr-4 font-medium text-neutral-900">{event.name}</td>
                <td className="py-2 pr-4 capitalize">{event.status}</td>
                <td className="py-2 pr-4">{event.entryCount}</td>
                <td className="py-2 pr-4">
                  <select
                    aria-label={`Change status for ${event.name}`}
                    value={event.status}
                    onChange={(e) =>
                      statusMutation.mutate({ id: event.id, status: e.target.value as EventStatus })
                    }
                    className="rounded-md border border-neutral-300 px-2 py-1 text-sm"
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
        </div>
      )}
    </div>
  );
}
