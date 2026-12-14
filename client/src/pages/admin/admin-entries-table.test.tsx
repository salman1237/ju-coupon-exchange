import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminEntries from "./AdminEntries";

const entriesPayload = {
  entries: [
    {
      id: "e1",
      eventId: "evt1",
      name: "Student One",
      phone: "01711111111",
      batch: "2020",
      status: "open",
      department: { id: "d1", nameEn: "Department of CSE" },
      hasHall: { id: "h1", nameEn: "Al Beruni Hall" },
      wantedHalls: [{ id: "h2", nameEn: "Rokeya Hall" }],
      anyHall: false,
      createdAt: new Date().toISOString(),
    },
  ],
  total: 1,
};

function renderWithClient() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AdminEntries />
    </QueryClientProvider>
  );
}

describe("AdminEntries", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.includes("/admin/entries")) {
          return Promise.resolve({ ok: true, status: 200, json: async () => entriesPayload });
        }
        return Promise.resolve({ ok: true, status: 200, json: async () => [] });
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders entry rows and action buttons, and links the export button with filters", async () => {
    renderWithClient();
    expect(screen.getByRole("heading", { name: "Entries" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Student One")).toBeInTheDocument());
    expect(screen.getByText("01711111111")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark sold" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();

    const exportLink = screen.getByRole("link", { name: "Export CSV" });
    expect(exportLink).toHaveAttribute("href", expect.stringContaining("/admin/entries/export.csv"));
  });
});
