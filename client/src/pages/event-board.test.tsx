import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EventBoard from "./EventBoard";

const halls = [{ id: "hall-1", nameEn: "Hall One", nameBn: null, gender: "male" }];
const departments = [{ id: "dept-1", nameEn: "Department of Testing", nameBn: null }];
const events = [{ id: "evt-1", name: "Test Feast", description: null, feastDate: null }];
const entries = [
  {
    id: "entry-1",
    eventId: "evt-1",
    name: "Alice",
    phone: "01712345678",
    batch: "47",
    note: null,
    anyHall: false,
    status: "open",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    department: departments[0],
    hasHall: halls[0],
    wantedHalls: [],
    isPerfectMatch: true,
  },
];

function mockApi() {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.includes("/entries")) return Promise.resolve({ ok: true, status: 200, json: async () => entries });
      if (url.includes("/halls")) return Promise.resolve({ ok: true, status: 200, json: async () => halls });
      if (url.includes("/departments")) return Promise.resolve({ ok: true, status: 200, json: async () => departments });
      if (url.endsWith("/events")) return Promise.resolve({ ok: true, status: 200, json: async () => events });
      return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
    })
  );
}

function renderBoard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/events/evt-1"]}>
        <Routes>
          <Route path="/events/:id" element={<EventBoard />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("EventBoard", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders entry cards from the entries endpoint, highlighting perfect matches", async () => {
    mockApi();
    renderBoard();
    await waitFor(() => expect(screen.getByText("Alice")).toBeInTheDocument());
    expect(screen.getByText("Perfect match")).toBeInTheDocument();
  });
});
