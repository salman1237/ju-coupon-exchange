import { useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, KeyRound, Pencil, Search, Trash2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { Card } from "../components/Card";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import { PageTransition } from "../components/PageTransition";
import { FIELD_CLASS, FIELD_LABEL_CLASS } from "../components/fieldStyles";
import type { Department, Entry, Hall } from "../types/api";

const PHONE_REGEX = /^01[3-9]\d{8}$/;

export default function ManageEntryByPhone() {
  const { id: eventId } = useParams<{ id: string }>();
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [entry, setEntry] = useState<Entry | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState(false);

  const hallsQuery = useQuery({ queryKey: ["halls", "all"], queryFn: () => api.get<Hall[]>("/halls") });
  const departmentsQuery = useQuery({ queryKey: ["departments"], queryFn: () => api.get<Department[]>("/departments") });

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
    setError("");
  }

  const ownHall = hallsQuery.data?.find((h) => h.id === hasHallId);
  const wantedHallOptions = useMemo(
    () => (hallsQuery.data ?? []).filter((h) => (ownHall ? h.gender === ownHall.gender : false) && h.id !== hasHallId),
    [hallsQuery.data, ownHall, hasHallId]
  );

  const findMutation = useMutation({
    mutationFn: () => api.post<Entry>(`/events/${eventId}/entries/find-mine`, { phone, pin }),
    onSuccess: (data) => {
      setEntry(data);
      setError("");
    },
    onError: (err) => {
      setEntry(null);
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    },
  });

  const markSoldMutation = useMutation({
    mutationFn: () => api.post<Entry>(`/entries/${entry!.id}/mark-sold`, { phone, pin }),
    onSuccess: (data) => {
      setEntry(data);
      setMessage("Marked as sold/exchanged.");
      setError("");
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Something went wrong."),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      api.patch<Entry>(`/entries/${entry!.id}`, {
        phone,
        pin,
        name,
        batch,
        departmentId,
        hasHallId,
        wantedHallIds: anyHall ? [] : wantedHallIds,
        anyHall,
        note: note || undefined,
      }),
    onSuccess: (data) => {
      setEntry(data);
      setMessage("Entry updated.");
      setError("");
      setEditing(false);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Something went wrong."),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/entries/${entry!.id}`, { phone, pin }),
    onSuccess: () => {
      setMessage("Entry deleted.");
      setEntry(null);
      setError("");
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Something went wrong."),
  });

  return (
    <PageTransition>
      <main className="min-h-screen px-4 py-10">
        <div className="mx-auto max-w-lg space-y-4">
          <Link
            to={`/events/${eventId}`}
            className="inline-flex items-center gap-1 text-sm font-medium text-neutral-500 transition hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to the board
          </Link>

          <Card className="p-6 sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Manage my entry</h1>
            <p className="mt-1 text-sm text-neutral-500">Lost your manage link? Verify with your phone and PIN instead.</p>

            {!entry && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setError("");
                  if (!PHONE_REGEX.test(phone)) {
                    setError("Enter a valid Bangladesh phone number (01XXXXXXXXX)");
                    return;
                  }
                  if (!/^\d{4,6}$/.test(pin)) {
                    setError("PIN must be 4-6 digits");
                    return;
                  }
                  findMutation.mutate();
                }}
                className="mt-5 space-y-4"
              >
                <div>
                  <label htmlFor="findPhone" className={FIELD_LABEL_CLASS}>
                    Phone number
                  </label>
                  <input id="findPhone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" className={FIELD_CLASS} />
                </div>
                <div>
                  <label htmlFor="findPin" className={FIELD_LABEL_CLASS}>
                    PIN
                  </label>
                  <input id="findPin" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} className={FIELD_CLASS} />
                </div>
                {error && (
                  <p className="flex items-center gap-1.5 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={findMutation.isPending}
                  icon={<Search className="h-4 w-4" aria-hidden="true" />}
                  className="w-full"
                >
                  {findMutation.isPending ? "Checking…" : "Find my entry"}
                </Button>
              </form>
            )}

            {entry && !editing && (
              <div className="mt-5 space-y-3 text-sm text-neutral-700">
                {message && <p className="rounded-lg bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">{message}</p>}
                {error && (
                  <p className="flex items-center gap-1.5 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {error}
                  </p>
                )}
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
                {entry.status === "open" && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700"
                      icon={<KeyRound className="h-3.5 w-3.5" aria-hidden="true" />}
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
                )}
              </div>
            )}

            {entry && editing && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateMutation.mutate();
                }}
                className="mt-5 space-y-4"
              >
                {error && (
                  <p className="flex items-center gap-1.5 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {error}
                  </p>
                )}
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
