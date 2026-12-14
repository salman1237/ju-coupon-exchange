import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminDashboard from "./AdminDashboard";

const dashboardPayload = {
  eventId: "evt1",
  eventName: "Test Event",
  totals: { total: 5, open: 3, sold: 2 },
  entriesPerHall: [{ hallId: "h1", nameEn: "Al Beruni Hall", count: 3 }],
  mostWantedHalls: [{ hallId: "h2", nameEn: "Rokeya Hall", count: 2 }],
  anyHallCount: 1,
  recentActivity: [
    { id: "a1", adminEmail: "admin@test.local", action: "create", entity: "Event", entityId: "evt1", createdAt: new Date().toISOString() },
  ],
};

function renderWithClient() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AdminDashboard />
    </QueryClientProvider>
  );
}

describe("AdminDashboard", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.includes("/admin/events")) {
          return Promise.resolve({ ok: true, status: 200, json: async () => [{ id: "evt1", name: "Test Event" }] });
        }
        return Promise.resolve({ ok: true, status: 200, json: async () => dashboardPayload });
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders stat tiles and chart data from the dashboard response", async () => {
    renderWithClient();
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("5")).toBeInTheDocument());
    expect(screen.getAllByText("3").length).toBeGreaterThan(0);
    expect(screen.getAllByText("2").length).toBeGreaterThan(0);
    expect(screen.getByText("Al Beruni Hall")).toBeInTheDocument();
    expect(screen.getByText("Rokeya Hall")).toBeInTheDocument();
  });
});
