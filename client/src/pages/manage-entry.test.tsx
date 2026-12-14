import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ManageEntry from "./ManageEntry";

const halls = [{ id: "hall-1", nameEn: "Hall One", nameBn: null, gender: "male" }];
const departments = [{ id: "dept-1", nameEn: "Department of Testing", nameBn: null }];
const entry = {
  id: "entry-1",
  eventId: "evt-1",
  name: "Alice",
  phone: "01712345678",
  batch: "47",
  note: null,
  anyHall: true,
  status: "open",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  department: departments[0],
  hasHall: halls[0],
  wantedHalls: [],
};

function mockApi() {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, options?: RequestInit) => {
      if (url.includes("/entries/by-token/")) {
        return Promise.resolve({ ok: true, status: 200, json: async () => entry });
      }
      if (url.includes("/mark-sold")) {
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ ...entry, status: "sold" }) });
      }
      if (url.includes("/halls")) return Promise.resolve({ ok: true, status: 200, json: async () => halls });
      if (url.includes("/departments")) return Promise.resolve({ ok: true, status: 200, json: async () => departments });
      if (options?.method === "DELETE") return Promise.resolve({ ok: true, status: 204, json: async () => ({}) });
      return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
    })
  );
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/entries/manage/tok-123"]}>
        <Routes>
          <Route path="/entries/manage/:token" element={<ManageEntry />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("ManageEntry", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the entry fetched by manage token", async () => {
    mockApi();
    renderPage();
    await waitFor(() => expect(screen.getByText("Alice", { exact: false })).toBeInTheDocument());
  });

  it("marks the entry sold on confirm", async () => {
    mockApi();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    renderPage();
    await waitFor(() => expect(screen.getByText("Mark as sold/exchanged")).toBeInTheDocument());
    await user.click(screen.getByText("Mark as sold/exchanged"));
    await waitFor(() => expect(screen.getByText("Marked as sold/exchanged.")).toBeInTheDocument());
  });

  it("does not delete without confirmation", async () => {
    mockApi();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    renderPage();
    await waitFor(() => expect(screen.getByText("Delete")).toBeInTheDocument());
    await user.click(screen.getByText("Delete"));
    expect(screen.queryByText("Entry deleted.")).not.toBeInTheDocument();
  });
});
