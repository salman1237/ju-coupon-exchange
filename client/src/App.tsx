import { Routes, Route } from "react-router-dom";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminEvents from "./pages/admin/AdminEvents";
import AdminHalls from "./pages/admin/AdminHalls";
import AdminDepartments from "./pages/admin/AdminDepartments";
import AdminAuditLog from "./pages/admin/AdminAuditLog";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminEntries from "./pages/admin/AdminEntries";
import Home from "./pages/Home";
import EventBoard from "./pages/EventBoard";
import PostCoupon from "./pages/PostCoupon";
import ManageEntry from "./pages/ManageEntry";
import ManageEntryByPhone from "./pages/ManageEntryByPhone";
import MyMatches from "./pages/MyMatches";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/events/:id" element={<EventBoard />} />
      <Route path="/events/:id/post" element={<PostCoupon />} />
      <Route path="/events/:id/manage" element={<ManageEntryByPhone />} />
      <Route path="/events/:id/matches" element={<MyMatches />} />
      <Route path="/entries/manage/:token" element={<ManageEntry />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="entries" element={<AdminEntries />} />
        <Route path="events" element={<AdminEvents />} />
        <Route path="halls" element={<AdminHalls />} />
        <Route path="departments" element={<AdminDepartments />} />
        <Route path="audit-log" element={<AdminAuditLog />} />
      </Route>
    </Routes>
  );
}
