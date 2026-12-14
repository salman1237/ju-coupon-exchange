import { Navigate, NavLink, Outlet } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";

const navItems = [
  { to: "/admin", label: "Dashboard", end: true },
  { to: "/admin/entries", label: "Entries" },
  { to: "/admin/events", label: "Events" },
  { to: "/admin/halls", label: "Halls" },
  { to: "/admin/departments", label: "Departments" },
  { to: "/admin/audit-log", label: "Audit Log" },
];

export default function AdminLayout() {
  const queryClient = useQueryClient();
  const meQuery = useQuery({
    queryKey: ["admin-me"],
    queryFn: () => api.get<{ email: string }>("/admin/me"),
    retry: false,
  });

  async function handleLogout() {
    await api.post("/admin/logout");
    queryClient.invalidateQueries({ queryKey: ["admin-me"] });
  }

  if (meQuery.isLoading) {
    return <div className="min-h-screen flex items-center justify-center text-neutral-500">Loading…</div>;
  }

  if (meQuery.isError) {
    return <Navigate to="/admin/login" replace />;
  }

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col md:flex-row">
      <nav className="md:w-56 bg-white border-b md:border-b-0 md:border-r border-neutral-200 p-4 flex md:flex-col gap-2">
        <div className="font-semibold text-neutral-900 mb-2 hidden md:block">Admin</div>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `px-3 py-2 rounded-md text-sm font-medium ${
                isActive ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
        <button
          onClick={handleLogout}
          className="px-3 py-2 rounded-md text-sm font-medium text-left text-neutral-700 hover:bg-neutral-100 md:mt-auto"
        >
          Logout ({meQuery.data?.email})
        </button>
      </nav>
      <main className="flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
