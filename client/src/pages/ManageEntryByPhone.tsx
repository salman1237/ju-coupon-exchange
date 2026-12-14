import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, KeyRound, Search, Trash2 } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { Card } from "../components/Card";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import { PageTransition } from "../components/PageTransition";
import { FIELD_CLASS, FIELD_LABEL_CLASS } from "../components/fieldStyles";
import type { Entry } from "../types/api";

const PHONE_REGEX = /^01[3-9]\d{8}$/;

export default function ManageEntryByPhone() {
  const { id: eventId } = useParams<{ id: string }>();
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [entry, setEntry] = useState<Entry | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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

            {entry && (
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
          </Card>
        </div>
      </main>
    </PageTransition>
  );
}
