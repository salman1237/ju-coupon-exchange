import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { GraduationCap } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { Card } from "../../components/Card";
import { Button } from "../../components/Button";
import { FIELD_CLASS, FIELD_ERROR_CLASS } from "../../components/fieldStyles";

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
      <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Departments</h1>

      <Card className="p-4">
        <form onSubmit={handleCreate} className="flex flex-wrap items-start gap-2">
          <div>
            <label className="sr-only" htmlFor="new-department-name">
              Department name
            </label>
            <input
              id="new-department-name"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Department name"
              className={`${FIELD_CLASS} w-72`}
            />
            {error && <p className={FIELD_ERROR_CLASS}>{error}</p>}
          </div>
          <Button type="submit" variant="primary" loading={createMutation.isPending} icon={<GraduationCap className="h-4 w-4" aria-hidden="true" />}>
            {createMutation.isPending ? "Creating…" : "Add department"}
          </Button>
        </form>
      </Card>

      {departmentsQuery.isLoading && <p className="text-neutral-500">Loading departments…</p>}
      {departmentsQuery.isError && <p className="text-red-600">Couldn't load departments.</p>}
      {departmentsQuery.data?.length === 0 && <p className="text-neutral-500">No departments yet.</p>}

      {departmentsQuery.data && departmentsQuery.data.length > 0 && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[320px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-left text-neutral-500">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Enabled</th>
              </tr>
            </thead>
            <tbody>
              {departmentsQuery.data.map((dept) => (
                <tr key={dept.id} className="border-b border-neutral-100 transition hover:bg-neutral-50/60">
                  <td className="px-4 py-3 font-medium text-neutral-900">{dept.nameEn}</td>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label={`Enabled: ${dept.nameEn}`}
                      checked={dept.enabled}
                      onChange={(e) => toggleMutation.mutate({ id: dept.id, enabled: e.target.checked })}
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
