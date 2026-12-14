import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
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
    <main className="min-h-screen bg-neutral-50 px-4 py-10">
      <div className="mx-auto max-w-lg space-y-4">
        <Link to={`/events/${eventId}`} className="text-sm text-neutral-500 hover:underline">
          &larr; Back to the board
        </Link>

        <div className="rounded-xl border border-neutral-200 bg-white p-6">
          <h1 className="text-xl font-semibold text-neutral-900">Manage my entry</h1>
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
              className="mt-4 space-y-4"
            >
              <div>
                <label htmlFor="findPhone" className="block text-sm font-medium text-neutral-700">
                  Phone number
                </label>
                <input
                  id="findPhone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="findPin" className="block text-sm font-medium text-neutral-700">
                  PIN
                </label>
                <input
                  id="findPin"
                  type="password"
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
                />
              </div>
              {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              <button
                type="submit"
                disabled={findMutation.isPending}
                className="w-full rounded-md bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                {findMutation.isPending ? "Checking…" : "Find my entry"}
              </button>
            </form>
          )}

          {entry && (
            <div className="mt-4 space-y-2 text-sm text-neutral-700">
              {message && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">{message}</p>}
              {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
              <p>
                <span className="font-medium">{entry.name}</span> · {entry.batch} · {entry.department.nameEn}
              </p>
              <p>
                <span className="font-medium">{entry.hasHall.nameEn}</span> &rarr;{" "}
                {entry.anyHall ? "Any hall" : entry.wantedHalls.map((h) => h.nameEn).join(", ")}
              </p>
              <p>
                Status: <span className="font-medium">{entry.status}</span>
              </p>
              {entry.status === "open" && (
                <div className="mt-3 flex flex-wrap gap-2">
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
                    onClick={() => {
                      if (confirm("Delete this entry? This can't be undone.")) deleteMutation.mutate();
                    }}
                    disabled={deleteMutation.isPending}
                    className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
