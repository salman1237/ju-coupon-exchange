import { useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import type { Department, Entry, Hall } from "../types/api";

export default function ManageEntry() {
  const { token } = useParams<{ token: string }>();
  const queryClient = useQueryClient();

  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const entryQuery = useQuery({
    queryKey: ["entry-by-token", token],
    queryFn: () => api.get<Entry>(`/entries/by-token/${token}`),
    enabled: Boolean(token),
    retry: false,
  });

  const hallsQuery = useQuery({ queryKey: ["halls", "all"], queryFn: () => api.get<Hall[]>("/halls") });
  const departmentsQuery = useQuery({ queryKey: ["departments"], queryFn: () => api.get<Department[]>("/departments") });

  const entry = entryQuery.data;

  const [name, setName] = useState("");
  const [batch, setBatch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [hasHallId, setHasHallId] = useState("");
  const [wantedHallIds, setWantedHallIds] = useState<string[]>([]);
  const [anyHall, setAnyHall] = useState(false);
  const [note, setNote] = useState("");

  function startEdit() {
    if (!entry) return;
    setName(entry.name);
    setBatch(entry.batch);
    setDepartmentId(entry.department.id);
    setHasHallId(entry.hasHall.id);
    setWantedHallIds(entry.wantedHalls.map((h) => h.id));
    setAnyHall(entry.anyHall);
    setNote(entry.note ?? "");
    setEditing(true);
    setActionError("");
  }

  const ownHall = hallsQuery.data?.find((h) => h.id === hasHallId);
  const wantedHallOptions = useMemo(
    () => (hallsQuery.data ?? []).filter((h) => (ownHall ? h.gender === ownHall.gender : false) && h.id !== hasHallId),
    [hallsQuery.data, ownHall, hasHallId]
  );

  const markSoldMutation = useMutation({
    mutationFn: () => api.post<Entry>(`/entries/${entry!.id}/mark-sold`, { manageToken: token }),
    onSuccess: () => {
      setActionMessage("Marked as sold/exchanged.");
      setActionError("");
      queryClient.invalidateQueries({ queryKey: ["entry-by-token", token] });
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : "Something went wrong."),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      api.patch<Entry>(`/entries/${entry!.id}`, {
        manageToken: token,
        name,
        batch,
        departmentId,
        hasHallId,
        wantedHallIds: anyHall ? [] : wantedHallIds,
        anyHall,
        note: note || undefined,
      }),
    onSuccess: () => {
      setActionMessage("Entry updated.");
      setActionError("");
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["entry-by-token", token] });
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : "Something went wrong."),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/entries/${entry!.id}`, { manageToken: token }),
    onSuccess: () => {
      setActionMessage("Entry deleted.");
      setActionError("");
      queryClient.invalidateQueries({ queryKey: ["entry-by-token", token] });
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : "Something went wrong."),
  });

  if (entryQuery.isLoading) {
    return (
      <main className="min-h-screen bg-neutral-50 px-4 py-10">
        <p className="mx-auto max-w-lg text-center text-neutral-500">Loading…</p>
      </main>
    );
  }

  if (entryQuery.isError || !entry) {
    return (
      <main className="min-h-screen bg-neutral-50 px-4 py-10">
        <p className="mx-auto max-w-lg rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-center text-red-700">
          This manage link is invalid or the entry no longer exists.
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-50 px-4 py-10">
      <div className="mx-auto max-w-lg space-y-4">
        <Link to={`/events/${entry.eventId}`} className="text-sm text-neutral-500 hover:underline">
          &larr; Back to the board
        </Link>

        <div className="rounded-xl border border-neutral-200 bg-white p-6">
          <h1 className="text-xl font-semibold text-neutral-900">Manage your entry</h1>

          {actionMessage && <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">{actionMessage}</p>}
          {actionError && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{actionError}</p>}

          {!editing ? (
            <div className="mt-4 space-y-2 text-sm text-neutral-700">
              <p>
                <span className="font-medium">{entry.name}</span> · {entry.batch} · {entry.department.nameEn}
              </p>
              <p>
                <span className="font-medium">{entry.hasHall.nameEn}</span> &rarr;{" "}
                {entry.anyHall ? "Any hall" : entry.wantedHalls.map((h) => h.nameEn).join(", ")}
              </p>
              {entry.note && <p className="italic text-neutral-500">{entry.note}</p>}
              <p>
                Status: <span className="font-medium">{entry.status}</span>
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {entry.status === "open" && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm("Mark this entry as sold/exchanged?")) markSoldMutation.mutate();
                      }}
                      disabled={markSoldMutation.isPending}
                      className="rounded-md bg-green-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                    >
                      Mark as sold/exchanged
                    </button>
                    <button
                      type="button"
                      onClick={startEdit}
                      className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700"
                    >
                      Edit
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Delete this entry? This can't be undone.")) deleteMutation.mutate();
                  }}
                  disabled={deleteMutation.isPending}
                  className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateMutation.mutate();
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-neutral-700">Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700">Batch</label>
                <input
                  value={batch}
                  onChange={(e) => setBatch(e.target.value)}
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700">Department</label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
                >
                  {departmentsQuery.data?.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700">Your hall</label>
                <select
                  value={hasHallId}
                  onChange={(e) => {
                    setHasHallId(e.target.value);
                    setWantedHallIds([]);
                  }}
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
                >
                  {hallsQuery.data?.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-neutral-700">
                  <input type="checkbox" checked={anyHall} onChange={(e) => setAnyHall(e.target.checked)} />
                  Any hall is fine
                </label>
                {!anyHall && (
                  <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-md border border-neutral-300 p-2">
                    {wantedHallOptions.map((h) => (
                      <label key={h.id} className="flex items-center gap-2 text-sm text-neutral-700">
                        <input
                          type="checkbox"
                          checked={wantedHallIds.includes(h.id)}
                          onChange={(e) =>
                            setWantedHallIds((prev) =>
                              e.target.checked ? [...prev, h.id] : prev.filter((id) => id !== h.id)
                            )
                          }
                        />
                        {h.nameEn}
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700">Note</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  Save changes
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
