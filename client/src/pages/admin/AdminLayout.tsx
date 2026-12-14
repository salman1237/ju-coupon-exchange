import { Navigate, NavLink, Outlet } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Calendar,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Table,
} from "lucide-react";
import { api } from "../../lib/api";

const navItems = [
  { to: "/admin", label: "Dashboard", end: true, icon: LayoutDashboard },
  { to: "/admin/entries", label: "Entries", icon: Table },
  { to: "/admin/events", label: "Events", icon: Calendar },
  { to: "/admin/halls", label: "Halls", icon: Building2 },
  { to: "/admin/departments", label: "Departments", icon: GraduationCap },
  { to: "/admin/audit-log", label: "Audit Log", icon: ScrollText },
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
    return <div className="flex min-h-screen items-center justify-center text-neutral-500">Loading…</div>;
  }

  if (meQuery.isError) {
    return <Navigate to="/admin/login" replace />;
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <nav className="flex gap-1 overflow-x-auto border-b border-neutral-200 bg-white p-3 md:w-60 md:flex-col md:overflow-visible md:border-b-0 md:border-r md:p-5">
        <div className="mb-3 hidden items-center gap-2 px-2 md:flex">
          <span className="text-sm font-bold uppercase tracking-wide text-brand-700">Admin</span>
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive ? "bg-brand-50 text-brand-700" : "text-neutral-700 hover:bg-neutral-100"
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </NavLink>
          );
        })}
        <button
          onClick={handleLogout}
          className="mt-0 flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 md:mt-auto"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Logout ({meQuery.data?.email})
        </button>
      </nav>
      <main className="flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
