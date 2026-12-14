import { Routes, Route } from "react-router-dom";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminEvents from "./pages/admin/AdminEvents";
import AdminHalls from "./pages/admin/AdminHalls";
import AdminDepartments from "./pages/admin/AdminDepartments";
import AdminAuditLog from "./pages/admin/AdminAuditLog";

function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-neutral-900">JU Coupon Exchange</h1>
        <p className="mt-2 text-neutral-600">Scaffold is up. Feature pages land in the next phases.</p>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route path="events" element={<AdminEvents />} />
        <Route path="halls" element={<AdminHalls />} />
        <Route path="departments" element={<AdminDepartments />} />
        <Route path="audit-log" element={<AdminAuditLog />} />
      </Route>
    </Routes>
  );
}
