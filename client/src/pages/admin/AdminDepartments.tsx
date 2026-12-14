import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../../lib/api";

type Department = {
  id: string;
  nameEn: string;
  nameBn: string | null;
  enabled: boolean;
};

export default function AdminDepartments() {
  const queryClient = useQueryClient();
  const [nameEn, setNameEn] = useState("");
  const [error, setError] = useState("");

  const departmentsQuery = useQuery({
    queryKey: ["admin-departments"],
    queryFn: () => api.get<Department[]>("/admin/departments"),
  });

  const createMutation = useMutation({
    mutationFn: () => api.post<Department>("/admin/departments", { nameEn }),
    onSuccess: () => {
      setNameEn("");
      setError("");
      queryClient.invalidateQueries({ queryKey: ["admin-departments"] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Something went wrong"),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      api.patch<Department>(`/admin/departments/${id}`, { enabled }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-departments"] }),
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
      <h1 className="text-xl font-semibold text-neutral-900">Departments</h1>

      <form onSubmit={handleCreate} className="flex flex-wrap gap-2 items-start">
        <div>
          <label className="sr-only" htmlFor="new-department-name">Department name</label>
          <input
            id="new-department-name"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="Department name"
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm w-72"
          />
          {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
        </div>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-neutral-900 text-white px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          {createMutation.isPending ? "Creating…" : "Add department"}
        </button>
      </form>

      {departmentsQuery.isLoading && <p className="text-neutral-500">Loading departments…</p>}
      {departmentsQuery.isError && <p className="text-red-600">Couldn't load departments.</p>}
      {departmentsQuery.data?.length === 0 && <p className="text-neutral-500">No departments yet.</p>}

      {departmentsQuery.data && departmentsQuery.data.length > 0 && (
        <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] text-sm border-collapse">
          <thead>
            <tr className="text-left text-neutral-500 border-b border-neutral-200">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Enabled</th>
            </tr>
          </thead>
          <tbody>
            {departmentsQuery.data.map((dept) => (
              <tr key={dept.id} className="border-b border-neutral-100">
                <td className="py-2 pr-4 font-medium text-neutral-900">{dept.nameEn}</td>
                <td className="py-2 pr-4">
                  <input
                    type="checkbox"
                    aria-label={`Enabled: ${dept.nameEn}`}
                    checked={dept.enabled}
                    onChange={(e) => toggleMutation.mutate({ id: dept.id, enabled: e.target.checked })}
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
