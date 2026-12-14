import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2 } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { Badge } from "../../components/Badge";
import { FIELD_CLASS, FIELD_ERROR_CLASS } from "../../components/fieldStyles";

type Gender = "male" | "female";

type Hall = {
  id: string;
  nameEn: string;
  nameBn: string | null;
  gender: Gender;
  enabled: boolean;
};

export default function AdminHalls() {
  const queryClient = useQueryClient();
  const [nameEn, setNameEn] = useState("");
  const [gender, setGender] = useState<Gender>("male");
  const [error, setError] = useState("");

  const hallsQuery = useQuery({
    queryKey: ["admin-halls"],
    queryFn: () => api.get<Hall[]>("/admin/halls"),
  });

  const createMutation = useMutation({
    mutationFn: () => api.post<Hall>("/admin/halls", { nameEn, gender }),
    onSuccess: () => {
      setNameEn("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["admin-halls"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Something went wrong"),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      api.patch<Hall>(`/admin/halls/${id}`, { enabled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-halls"] }),
  });

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!nameEn.trim()) {
      setError("Name is required");
      return;
    }
    createMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Halls</h1>

      <Card className="p-4">
        <form onSubmit={handleCreate} className="flex flex-wrap items-start gap-2">
          <div>
            <label className="sr-only" htmlFor="new-hall-name">
              Hall name
            </label>
            <input
              id="new-hall-name"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Hall name"
              className={`${FIELD_CLASS} w-64`}
            />
            {error && <p className={FIELD_ERROR_CLASS}>{error}</p>}
          </div>
          <label className="sr-only" htmlFor="new-hall-gender">
            Hall gender
          </label>
          <select id="new-hall-gender" value={gender} onChange={(e) => setGender(e.target.value as Gender)} className={FIELD_CLASS}>
            <option value="male">male</option>
            <option value="female">female</option>
          </select>
          <Button type="submit" variant="primary" loading={createMutation.isPending} icon={<Building2 className="h-4 w-4" aria-hidden="true" />}>
            {createMutation.isPending ? "Creating…" : "Add hall"}
          </Button>
        </form>
      </Card>

      {hallsQuery.isLoading && <p className="text-neutral-500">Loading halls…</p>}
      {hallsQuery.isError && <p className="text-red-600">Couldn't load halls.</p>}
      {hallsQuery.data?.length === 0 && <p className="text-neutral-500">No halls yet.</p>}

      {hallsQuery.data && hallsQuery.data.length > 0 && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[420px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-left text-neutral-500">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Gender</th>
                <th className="px-4 py-3 font-medium">Enabled</th>
              </tr>
            </thead>
            <tbody>
              {hallsQuery.data.map((hall) => (
                <tr key={hall.id} className="border-b border-neutral-100 transition hover:bg-neutral-50/60">
                  <td className="px-4 py-3 font-medium text-neutral-900">{hall.nameEn}</td>
                  <td className="px-4 py-3">
                    <Badge variant={hall.gender === "male" ? "brand" : "success"} className="capitalize">
                      {hall.gender}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label={`Enabled: ${hall.nameEn}`}
                      checked={hall.enabled}
                      onChange={(e) => toggleMutation.mutate({ id: hall.id, enabled: e.target.checked })}
                      className="h-4 w-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
                    />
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
