import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import MyMatches from "./MyMatches";

const halls = [{ id: "hall-1", nameEn: "Hall One", nameBn: null, gender: "male" }];
const departments = [{ id: "dept-1", nameEn: "Department of Testing", nameBn: null }];
const myEntry = {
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
const matchEntry = { ...myEntry, id: "entry-2", name: "Bob" };

function mockApi(options: { matches?: unknown[] } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.includes("/find-mine")) return Promise.resolve({ ok: true, status: 200, json: async () => myEntry });
      if (url.includes("/matches")) {
        return Promise.resolve({ ok: true, status: 200, json: async () => options.matches ?? [] });
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
    })
  );
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/events/evt-1/matches"]}>
        <Routes>
          <Route path="/events/:id/matches" element={<MyMatches />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

async function findMyEntry(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Phone number"), "01712345678");
  await user.type(screen.getByLabelText("PIN"), "1234");
  await user.click(screen.getByText("Find my matches"));
  await waitFor(() => expect(screen.getByText("Alice", { exact: false })).toBeInTheDocument());
}

describe("MyMatches", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows matches for the found entry", async () => {
    mockApi({ matches: [matchEntry] });
    const user = userEvent.setup();
    renderPage();
    await findMyEntry(user);

    expect(await screen.findByText("Bob", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("1 match found")).toBeInTheDocument();
  });

  it("shows an empty state when there are no matches", async () => {
    mockApi({ matches: [] });
    const user = userEvent.setup();
    renderPage();
    await findMyEntry(user);

    expect(await screen.findByText(/no one matches your swap yet/i)).toBeInTheDocument();
  });

  it("shows an error for an unknown phone/PIN", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve({
          ok: false,
          status: 403,
          json: async () => ({ error: { message: "No open entry found for that phone number and PIN" } }),
        })
      )
    );
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByLabelText("Phone number"), "01712345678");
    await user.type(screen.getByLabelText("PIN"), "9999");
    await user.click(screen.getByText("Find my matches"));

    expect(await screen.findByText("No open entry found for that phone number and PIN")).toBeInTheDocument();
  });
});
