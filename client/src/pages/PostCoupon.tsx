import { useMemo, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Check, Copy, Shuffle, ArrowLeft, KeyRound, Send, Sparkles, UserRound, Users } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { Card } from "../components/Card";
import { Button } from "../components/Button";
import { PageTransition } from "../components/PageTransition";
import { EntryCard } from "../components/EntryCard";
import { FIELD_CLASS, FIELD_LABEL_CLASS, FIELD_ERROR_CLASS } from "../components/fieldStyles";
import type { CreateEntryResponse, Department, Entry, Hall } from "../types/api";

const PHONE_REGEX = /^01[3-9]\d{8}$/;

function SectionLabel({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-brand-700">
      {icon}
      {children}
    </p>
  );
}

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

  const matchesQuery = useQuery({
    queryKey: ["matches", result?.id],
    queryFn: () => api.get<Entry[]>(`/entries/${result!.id}/matches`),
    enabled: Boolean(result?.id),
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
    const matches = matchesQuery.data ?? [];
    return (
      <PageTransition>
        <main className="flex min-h-screen flex-col items-center px-4 py-10">
          <Card className="w-full max-w-lg border-emerald-200 bg-emerald-50/70 p-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
            <h1 className="mt-4 text-xl font-bold text-emerald-900">Your coupon is posted!</h1>
            <p className="mt-2 text-sm text-emerald-800">
              Save this private link — it's the only way to edit, mark sold, or delete your entry later.
            </p>
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 py-2 shadow-soft">
              <code className="flex-1 overflow-x-auto text-left text-sm text-neutral-700">{manageUrl}</code>
              <Button
                variant="primary"
                size="sm"
                className="shrink-0 bg-emerald-700 hover:bg-emerald-800"
                onClick={handleCopy}
                icon={copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {copied ? "Copied!" : "Copy"}
              </Button>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/events/${eventId}`)}
              className="mt-6 text-sm font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-900"
            >
              Back to the board
            </button>
          </Card>

          <div className="mt-6 w-full max-w-lg text-left">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-neutral-700">
              <Users className="h-4 w-4 text-brand-600" aria-hidden="true" />
              Matches for your coupon
            </p>
            {matchesQuery.isLoading && <p className="mt-2 text-sm text-neutral-500">Checking the board…</p>}
            {!matchesQuery.isLoading && matches.length === 0 && (
              <p className="mt-2 text-sm text-neutral-500">
                No one matches your swap yet — check back later, or browse the board yourself.
              </p>
            )}
            {matches.length > 0 && (
              <div className="mt-3 space-y-3">
                {matches.map((m) => (
                  <EntryCard key={m.id} entry={m} />
                ))}
              </div>
            )}
          </div>
        </main>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <main className="min-h-screen px-4 py-10">
        <div className="mx-auto max-w-lg">
          <Link
            to={`/events/${eventId}`}
            className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-neutral-500 transition hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to the board
          </Link>

          <Card className="p-6 sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Post your coupon</h1>
            <p className="mt-1 text-sm text-neutral-500">Takes less than a minute. No account needed.</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-6">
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

              <section>
                <SectionLabel icon={<UserRound className="h-3.5 w-3.5" aria-hidden="true" />}>Your details</SectionLabel>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="name" className={FIELD_LABEL_CLASS}>
                      Your name
                    </label>
                    <input id="name" value={name} onChange={(e) => setName(e.target.value)} className={FIELD_CLASS} />
                    {fieldErrors.name && <p className={FIELD_ERROR_CLASS}>{fieldErrors.name}</p>}
                  </div>

                  <div>
                    <label htmlFor="phone" className={FIELD_LABEL_CLASS}>
                      Phone number
                    </label>
                    <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" className={FIELD_CLASS} />
                    {fieldErrors.phone && <p className={FIELD_ERROR_CLASS}>{fieldErrors.phone}</p>}
                  </div>

                  <div>
                    <label htmlFor="batch" className={FIELD_LABEL_CLASS}>
                      Batch
                    </label>
                    <input id="batch" value={batch} onChange={(e) => setBatch(e.target.value)} className={FIELD_CLASS} />
                    {fieldErrors.batch && <p className={FIELD_ERROR_CLASS}>{fieldErrors.batch}</p>}
                  </div>

                  <div>
                    <label htmlFor="department" className={FIELD_LABEL_CLASS}>
                      Department / Institute
                    </label>
                    <select id="department" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className={FIELD_CLASS}>
                      <option value="">Select…</option>
                      {departmentsQuery.data?.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.nameEn}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.departmentId && <p className={FIELD_ERROR_CLASS}>{fieldErrors.departmentId}</p>}
                  </div>
                </div>
              </section>

              <section className="border-t border-neutral-100 pt-6">
                <SectionLabel icon={<Shuffle className="h-3.5 w-3.5" aria-hidden="true" />}>Your coupon</SectionLabel>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="hasHall" className={FIELD_LABEL_CLASS}>
                      Your hall (the coupon you have)
                    </label>
                    <select
                      id="hasHall"
                      value={hasHallId}
                      onChange={(e) => {
                        setHasHallId(e.target.value);
                        setWantedHallIds([]);
                      }}
                      className={FIELD_CLASS}
                    >
                      <option value="">Select…</option>
                      {hallsQuery.data?.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.nameEn}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.hasHallId && <p className={FIELD_ERROR_CLASS}>{fieldErrors.hasHallId}</p>}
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
                      <div className="mt-2">
                        <span className={FIELD_LABEL_CLASS}>Wanted hall(s)</span>
                        <div
                          data-testid="wanted-hall-options"
                          className="mt-1 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-neutral-300 bg-white p-2.5 shadow-soft"
                        >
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
                                className="h-4 w-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
                              />
                              {h.nameEn}
                            </label>
                          ))}
                        </div>
                        {fieldErrors.wantedHallIds && <p className={FIELD_ERROR_CLASS}>{fieldErrors.wantedHallIds}</p>}
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="note" className={FIELD_LABEL_CLASS}>
                      Note (optional)
                    </label>
                    <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={FIELD_CLASS} />
                  </div>
                </div>
              </section>

              <section className="border-t border-neutral-100 pt-6">
                <SectionLabel icon={<KeyRound className="h-3.5 w-3.5" aria-hidden="true" />}>Set a PIN</SectionLabel>
                <div>
                  <label htmlFor="pin" className={FIELD_LABEL_CLASS}>
                    4-6 digit PIN
                  </label>
                  <input id="pin" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} className={FIELD_CLASS} />
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-neutral-500">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    You'll need this (or your manage link) to edit or mark your entry sold.
                  </p>
                  {fieldErrors.pin && <p className={FIELD_ERROR_CLASS}>{fieldErrors.pin}</p>}
                </div>
              </section>

              {submitError && <p className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{submitError}</p>}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={createMutation.isPending}
                icon={<Send className="h-4 w-4" aria-hidden="true" />}
                className="w-full"
              >
                {createMutation.isPending ? "Posting…" : "Post coupon"}
              </Button>
            </form>
          </Card>
        </div>
      </main>
    </PageTransition>
  );
}
