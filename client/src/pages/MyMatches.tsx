import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Search, Sparkles, Users } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { Card } from "../components/Card";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import { EntryCard } from "../components/EntryCard";
import { PageTransition } from "../components/PageTransition";
import { FIELD_CLASS, FIELD_LABEL_CLASS } from "../components/fieldStyles";
import type { Entry } from "../types/api";

const PHONE_REGEX = /^01[3-9]\d{8}$/;

export default function MyMatches() {
  const { id: eventId } = useParams<{ id: string }>();
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [entry, setEntry] = useState<Entry | null>(null);
  const [error, setError] = useState("");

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

  const matchesQuery = useQuery({
    queryKey: ["matches", entry?.id],
    queryFn: () => api.get<Entry[]>(`/entries/${entry!.id}/matches`),
    enabled: Boolean(entry?.id),
  });
  const matches = matchesQuery.data ?? [];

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
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">My matches</h1>
            <p className="mt-1 text-sm text-neutral-500">Enter your phone and PIN to see who'd swap with you.</p>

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
                  <label htmlFor="matchesPhone" className={FIELD_LABEL_CLASS}>
                    Phone number
                  </label>
                  <input
                    id="matchesPhone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className={FIELD_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="matchesPin" className={FIELD_LABEL_CLASS}>
                    PIN
                  </label>
                  <input
                    id="matchesPin"
                    type="password"
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    className={FIELD_CLASS}
                  />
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
                  {findMutation.isPending ? "Checking…" : "Find my matches"}
                </Button>
              </form>
            )}

            {entry && (
              <div className="mt-5 space-y-3 text-sm text-neutral-700">
                <p>
                  Your entry: <span className="font-semibold text-neutral-900">{entry.name}</span> · {entry.batch} ·{" "}
                  {entry.department.nameEn}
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
                <button
                  type="button"
                  onClick={() => {
                    setEntry(null);
                    setError("");
                  }}
                  className="text-xs font-medium text-neutral-500 underline underline-offset-2 hover:text-brand-700"
                >
                  Not you? Search again
                </button>
              </div>
            )}
          </Card>

          {entry && (
            <div>
              <p className="flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
                <Users className="h-4 w-4 text-brand-600" aria-hidden="true" />
                {matches.length > 0
                  ? `${matches.length} match${matches.length > 1 ? "es" : ""} found`
                  : "Your matches"}
              </p>
              {matchesQuery.isLoading && <p className="mt-2 text-sm text-neutral-500">Checking the board…</p>}
              {!matchesQuery.isLoading && matches.length === 0 && (
                <Card className="mt-3 px-6 py-10 text-center">
                  <Sparkles className="mx-auto h-8 w-8 text-neutral-300" aria-hidden="true" />
                  <p className="mt-3 text-neutral-500">No one matches your swap yet. Check back later!</p>
                </Card>
              )}
              {matches.length > 0 && (
                <div className="mt-3 space-y-3">
                  {matches.map((m) => (
                    <EntryCard key={m.id} entry={m} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </PageTransition>
  );
}
