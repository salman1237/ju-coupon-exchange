import { useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Pencil, ShieldAlert, Trash2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { Card } from "../components/Card";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import { PageTransition } from "../components/PageTransition";
import { FIELD_CLASS, FIELD_LABEL_CLASS } from "../components/fieldStyles";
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
      <PageTransition>
        <main className="flex min-h-screen items-center justify-center px-4 py-10">
          <p className="text-neutral-500">Loading…</p>
        </main>
      </PageTransition>
    );
  }

  if (entryQuery.isError || !entry) {
    return (
      <PageTransition>
        <main className="flex min-h-screen items-center justify-center px-4 py-10">
          <Card className="max-w-lg border-red-200 bg-red-50 px-6 py-8 text-center">
            <ShieldAlert className="mx-auto h-8 w-8 text-red-500" aria-hidden="true" />
            <p className="mt-3 text-red-700">This manage link is invalid or the entry no longer exists.</p>
          </Card>
        </main>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <main className="min-h-screen px-4 py-10">
        <div className="mx-auto max-w-lg space-y-4">
          <Link
            to={`/events/${entry.eventId}`}
            className="inline-flex items-center gap-1 text-sm font-medium text-neutral-500 transition hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to the board
          </Link>

          <Card className="p-6 sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Manage your entry</h1>

            {actionMessage && (
              <p className="mt-3 rounded-lg bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">{actionMessage}</p>
            )}
            {actionError && (
              <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {actionError}
              </p>
            )}

            {!editing ? (
              <div className="mt-5 space-y-3 text-sm text-neutral-700">
                <p>
                  <span className="font-semibold text-neutral-900">{entry.name}</span> · {entry.batch} · {entry.department.nameEn}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="brand">{entry.hasHall.nameEn}</Badge>
                  <span className="text-neutral-400">&rarr;</span>
                  {entry.anyHall ? (
                    <Badge variant="neutral">Any hall</Badge>
                  ) : (
                    entry.wantedHalls.map((h) => (
                      <Badge key={h.id} variant="neutral">
                        {h.nameEn}
                      </Badge>
                    ))
                  )}
                </div>
                {entry.note && <p className="italic text-neutral-500">{entry.note}</p>}
                <p>
                  Status:{" "}
                  <Badge variant={entry.status === "sold" ? "warning" : "success"} className="capitalize">
                    {entry.status}
                  </Badge>
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {entry.status === "open" && (
                    <>
                      <Button
                        variant="primary"
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700"
                        onClick={() => {
                          if (confirm("Mark this entry as sold/exchanged?")) markSoldMutation.mutate();
                        }}
                        loading={markSoldMutation.isPending}
                      >
                        Mark as sold/exchanged
                      </Button>
                      <Button variant="secondary" size="sm" icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />} onClick={startEdit}>
                        Edit
                      </Button>
                    </>
                  )}
                  <Button
                    variant="danger"
                    size="sm"
                    icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => {
                      if (confirm("Delete this entry? This can't be undone.")) deleteMutation.mutate();
                    }}
                    loading={deleteMutation.isPending}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateMutation.mutate();
                }}
                className="mt-5 space-y-4"
              >
                <div>
                  <label className={FIELD_LABEL_CLASS}>Name</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} className={FIELD_CLASS} />
                </div>
                <div>
                  <label className={FIELD_LABEL_CLASS}>Batch</label>
                  <input value={batch} onChange={(e) => setBatch(e.target.value)} className={FIELD_CLASS} />
                </div>
                <div>
                  <label className={FIELD_LABEL_CLASS}>Department</label>
                  <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className={FIELD_CLASS}>
                    {departmentsQuery.data?.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={FIELD_LABEL_CLASS}>Your hall</label>
                  <select
                    value={hasHallId}
                    onChange={(e) => {
                      setHasHallId(e.target.value);
                      setWantedHallIds([]);
                    }}
                    className={FIELD_CLASS}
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
                    <input
                      type="checkbox"
                      checked={anyHall}
                      onChange={(e) => setAnyHall(e.target.checked)}
                      className="h-4 w-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
                    />
                    Any hall is fine
                  </label>
                  {!anyHall && (
                    <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-neutral-300 bg-white p-2.5 shadow-soft">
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
                            className="h-4 w-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
                          />
                          {h.nameEn}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className={FIELD_LABEL_CLASS}>Note</label>
                  <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={FIELD_CLASS} />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" variant="primary" loading={updateMutation.isPending}>
                    Save changes
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </Card>
        </div>
      </main>
    </PageTransition>
  );
}
