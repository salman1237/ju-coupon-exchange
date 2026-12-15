import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ManageEntryByPhone from "./ManageEntryByPhone";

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
      if (url.includes("/find-mine")) return Promise.resolve({ ok: true, status: 200, json: async () => entry });
      if (url.includes("/halls")) return Promise.resolve({ ok: true, status: 200, json: async () => halls });
      if (url.includes("/departments")) return Promise.resolve({ ok: true, status: 200, json: async () => departments });
      if (options?.method === "PATCH") {
        const body = JSON.parse((options.body as string) ?? "{}");
        return Promise.resolve({ ok: true, status: 200, json: async () => ({ ...entry, name: body.name ?? entry.name }) });
      }
      if (options?.method === "DELETE") return Promise.resolve({ ok: true, status: 204, json: async () => ({}) });
      return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
    })
  );
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/events/evt-1/manage"]}>
        <Routes>
          <Route path="/events/:id/manage" element={<ManageEntryByPhone />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

async function findEntry(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Phone number"), "01712345678");
  await user.type(screen.getByLabelText("PIN"), "1234");
  await user.click(screen.getByText("Find my entry"));
  await waitFor(() => expect(screen.getByText("Alice", { exact: false })).toBeInTheDocument());
}

describe("ManageEntryByPhone", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("finds the entry by phone and PIN", async () => {
    mockApi();
    const user = userEvent.setup();
    renderPage();
    await findEntry(user);
  });

  it("lets the owner edit their entry and saves the change", async () => {
    mockApi();
    const user = userEvent.setup();
    renderPage();
    await findEntry(user);

    await user.click(screen.getByText("Edit"));
    const nameInput = await screen.findByDisplayValue("Alice");
    await user.clear(nameInput);
    await user.type(nameInput, "Alicia");
    await user.click(screen.getByText("Save changes"));

    await waitFor(() => expect(screen.getByText("Entry updated.")).toBeInTheDocument());
    expect(screen.getByText("Alicia", { exact: false })).toBeInTheDocument();

    const patchCall = (fetch as ReturnType<typeof vi.fn>).mock.calls.find(([, options]) => options?.method === "PATCH");
    expect(patchCall).toBeTruthy();
    const body = JSON.parse(patchCall![1].body as string);
    expect(body.phone).toBe("01712345678");
    expect(body.pin).toBe("1234");
    expect(body.name).toBe("Alicia");
  });

  it("cancels out of the edit form without saving", async () => {
    mockApi();
    const user = userEvent.setup();
    renderPage();
    await findEntry(user);

    await user.click(screen.getByText("Edit"));
    await screen.findByDisplayValue("Alice");
    await user.click(screen.getByText("Cancel"));

    expect(screen.queryByDisplayValue("Alice")).not.toBeInTheDocument();
    expect(screen.getByText("Alice", { exact: false })).toBeInTheDocument();
  });
});
