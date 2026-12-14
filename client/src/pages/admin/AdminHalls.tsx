import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../../lib/api";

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
      <h1 className="text-xl font-semibold text-neutral-900">Halls</h1>

      <form onSubmit={handleCreate} className="flex flex-wrap gap-2 items-start">
        <div>
          <label className="sr-only" htmlFor="new-hall-name">Hall name</label>
          <input
            id="new-hall-name"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="Hall name"
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm w-64"
          />
          {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
        </div>
        <label className="sr-only" htmlFor="new-hall-gender">Hall gender</label>
        <select
          id="new-hall-gender"
          value={gender}
          onChange={(e) => setGender(e.target.value as Gender)}
          className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
        >
          <option value="male">male</option>
          <option value="female">female</option>
        </select>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-neutral-900 text-white px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          {createMutation.isPending ? "Creating…" : "Add hall"}
        </button>
      </form>

      {hallsQuery.isLoading && <p className="text-neutral-500">Loading halls…</p>}
      {hallsQuery.isError && <p className="text-red-600">Couldn't load halls.</p>}
      {hallsQuery.data?.length === 0 && <p className="text-neutral-500">No halls yet.</p>}

      {hallsQuery.data && hallsQuery.data.length > 0 && (
        <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm border-collapse">
          <thead>
            <tr className="text-left text-neutral-500 border-b border-neutral-200">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Gender</th>
              <th className="py-2 pr-4">Enabled</th>
            </tr>
          </thead>
          <tbody>
            {hallsQuery.data.map((hall) => (
              <tr key={hall.id} className="border-b border-neutral-100">
                <td className="py-2 pr-4 font-medium text-neutral-900">{hall.nameEn}</td>
                <td className="py-2 pr-4 capitalize">{hall.gender}</td>
                <td className="py-2 pr-4">
                  <input
                    type="checkbox"
                    aria-label={`Enabled: ${hall.nameEn}`}
                    checked={hall.enabled}
                    onChange={(e) => toggleMutation.mutate({ id: hall.id, enabled: e.target.checked })}
                  />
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
