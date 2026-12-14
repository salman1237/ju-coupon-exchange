import { useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import type { CreateEntryResponse, Department, Hall } from "../types/api";

const PHONE_REGEX = /^01[3-9]\d{8}$/;

export default function PostCoupon() {
  const { id: eventId } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [batch, setBatch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [hasHallId, setHasHallId] = useState("");
  const [wantedHallIds, setWantedHallIds] = useState<string[]>([]);
  const [anyHall, setAnyHall] = useState(false);
  const [note, setNote] = useState("");
  const [pin, setPin] = useState("");
  const [website, setWebsite] = useState(""); // honeypot

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState<CreateEntryResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const hallsQuery = useQuery({
    queryKey: ["halls", "all"],
    queryFn: () => api.get<Hall[]>("/halls"),
  });
  const departmentsQuery = useQuery({
    queryKey: ["departments"],
    queryFn: () => api.get<Department[]>("/departments"),
  });

  const ownHall = hallsQuery.data?.find((h) => h.id === hasHallId);
  const wantedHallOptions = useMemo(
    () => (hallsQuery.data ?? []).filter((h) => (ownHall ? h.gender === ownHall.gender : false) && h.id !== hasHallId),
    [hallsQuery.data, ownHall, hasHallId]
  );

  const createMutation = useMutation({
    mutationFn: () =>
      api.post<CreateEntryResponse>(`/events/${eventId}/entries`, {
        name,
        phone,
        batch,
        departmentId,
        hasHallId,
        wantedHallIds: anyHall ? [] : wantedHallIds,
        anyHall,
        note: note || undefined,
        pin,
        website: website || undefined,
      }),
    onSuccess: (data) => {
      setResult(data);
      setSubmitError("");
      setFieldErrors({});
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
        const flat: Record<string, string> = {};
        for (const [key, msgs] of Object.entries(err.fields ?? {})) {
          if (msgs && msgs[0]) flat[key] = msgs[0];
        }
        setFieldErrors(flat);
      } else {
        setSubmitError("Something went wrong. Please try again.");
      }
    },
  });

  function validate(): boolean {
    const errors: Record<string, string> = {};
    if (!name.trim()) errors.name = "Name is required";
    if (!PHONE_REGEX.test(phone)) errors.phone = "Enter a valid Bangladesh phone number (01XXXXXXXXX)";
    if (!batch.trim()) errors.batch = "Batch is required";
    if (!departmentId) errors.departmentId = "Select your department";
    if (!hasHallId) errors.hasHallId = "Select your hall";
    if (!anyHall && wantedHallIds.length === 0) errors.wantedHallIds = "Select at least one wanted hall, or choose Any hall";
    if (!/^\d{4,6}$/.test(pin)) errors.pin = "PIN must be 4-6 digits";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    if (!validate()) return;
    createMutation.mutate();
  }

  function handleCopy() {
    if (!result) return;
    const url = `${window.location.origin}/entries/manage/${result.manageToken}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  if (result) {
    const manageUrl = `${window.location.origin}/entries/manage/${result.manageToken}`;
    return (
      <main className="min-h-screen bg-neutral-50 px-4 py-10">
        <div className="mx-auto max-w-lg rounded-xl border border-green-200 bg-green-50 p-6">
          <h1 className="text-xl font-semibold text-green-900">Your coupon is posted!</h1>
          <p className="mt-2 text-sm text-green-800">
            Save this private link — it's the only way to edit, mark sold, or delete your entry later.
          </p>
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-green-300 bg-white px-3 py-2">
            <code className="flex-1 overflow-x-auto text-sm text-neutral-700">{manageUrl}</code>
            <button
              type="button"
              onClick={handleCopy}
              className="shrink-0 rounded-md bg-green-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-800"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/events/${eventId}`)}
            className="mt-6 text-sm font-medium text-green-800 underline"
          >
            Back to the board
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-neutral-50 px-4 py-10">
      <form onSubmit={handleSubmit} className="mx-auto max-w-lg space-y-5 rounded-xl border border-neutral-200 bg-white p-6">
        <h1 className="text-xl font-semibold text-neutral-900">Post your coupon</h1>

        {/* Honeypot: hidden from real users, bots often fill every field */}
        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />

        <div>
          <label htmlFor="name" className="block text-sm font-medium text-neutral-700">
            Your name
          </label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          {fieldErrors.name && <p className="mt-1 text-sm text-red-600">{fieldErrors.name}</p>}
        </div>

        <div>
          <label htmlFor="phone" className="block text-sm font-medium text-neutral-700">
            Phone number
          </label>
          <input
            id="phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          {fieldErrors.phone && <p className="mt-1 text-sm text-red-600">{fieldErrors.phone}</p>}
        </div>

        <div>
          <label htmlFor="batch" className="block text-sm font-medium text-neutral-700">
            Batch
          </label>
          <input
            id="batch"
            value={batch}
            onChange={(e) => setBatch(e.target.value)}
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          {fieldErrors.batch && <p className="mt-1 text-sm text-red-600">{fieldErrors.batch}</p>}
        </div>

        <div>
          <label htmlFor="department" className="block text-sm font-medium text-neutral-700">
            Department / Institute
          </label>
          <select
            id="department"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          >
            <option value="">Select…</option>
            {departmentsQuery.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nameEn}
              </option>
            ))}
          </select>
          {fieldErrors.departmentId && <p className="mt-1 text-sm text-red-600">{fieldErrors.departmentId}</p>}
        </div>

        <div>
          <label htmlFor="hasHall" className="block text-sm font-medium text-neutral-700">
            Your hall (the coupon you have)
          </label>
          <select
            id="hasHall"
            value={hasHallId}
            onChange={(e) => {
              setHasHallId(e.target.value);
              setWantedHallIds([]);
            }}
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          >
            <option value="">Select…</option>
            {hallsQuery.data?.map((h) => (
              <option key={h.id} value={h.id}>
                {h.nameEn}
              </option>
            ))}
          </select>
          {fieldErrors.hasHallId && <p className="mt-1 text-sm text-red-600">{fieldErrors.hasHallId}</p>}
        </div>

        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-neutral-700">
            <input type="checkbox" checked={anyHall} onChange={(e) => setAnyHall(e.target.checked)} />
            Any hall is fine
          </label>

          {!anyHall && (
            <div className="mt-2">
              <span className="block text-sm font-medium text-neutral-700">Wanted hall(s)</span>
              <div data-testid="wanted-hall-options" className="mt-1 max-h-40 space-y-1 overflow-y-auto rounded-md border border-neutral-300 p-2">
                {!hasHallId && <p className="text-sm text-neutral-400">Select your hall first.</p>}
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
              {fieldErrors.wantedHallIds && <p className="mt-1 text-sm text-red-600">{fieldErrors.wantedHallIds}</p>}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="note" className="block text-sm font-medium text-neutral-700">
            Note (optional)
          </label>
          <textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="pin" className="block text-sm font-medium text-neutral-700">
            Set a 4-6 digit PIN
          </label>
          <input
            id="pin"
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-neutral-500">You'll need this (or your manage link) to edit or mark your entry sold.</p>
          {fieldErrors.pin && <p className="mt-1 text-sm text-red-600">{fieldErrors.pin}</p>}
        </div>

        {submitError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{submitError}</p>}

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="w-full rounded-md bg-neutral-900 px-4 py-2.5 text-sm font-medium text-white transition active:scale-[0.98] disabled:opacity-50"
        >
          {createMutation.isPending ? "Posting…" : "Post coupon"}
        </button>
      </form>
    </main>
  );
}
