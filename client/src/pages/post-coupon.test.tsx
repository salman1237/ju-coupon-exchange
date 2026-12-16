import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PostCoupon from "./PostCoupon";

const halls = [
  { id: "hall-male-1", nameEn: "Male Hall 1", nameBn: null, gender: "male" },
  { id: "hall-male-2", nameEn: "Male Hall 2", nameBn: null, gender: "male" },
  { id: "hall-female-1", nameEn: "Female Hall 1", nameBn: null, gender: "female" },
];
const departments = [{ id: "dept-1", nameEn: "Department of Testing", nameBn: null }];

const createdEntry = {
  id: "entry-new-1",
  manageToken: "tok-new-1",
};

const matchEntry = {
  id: "entry-match-1",
  eventId: "evt-1",
  name: "Matchy McMatchface",
  phone: "01911112222",
  batch: "48",
  note: null,
  anyHall: false,
  status: "open",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  department: departments[0],
  hasHall: halls[1],
  wantedHalls: [halls[0]],
};

function mockApi(options: { matches?: unknown[] } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (url.includes("/halls")) return Promise.resolve({ ok: true, status: 200, json: async () => halls });
      if (url.includes("/departments")) return Promise.resolve({ ok: true, status: 200, json: async () => departments });
      if (url.includes("/matches")) {
        return Promise.resolve({ ok: true, status: 200, json: async () => options.matches ?? [] });
      }
      if (init?.method === "POST" && url.includes("/entries")) {
        return Promise.resolve({ ok: true, status: 201, json: async () => createdEntry });
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
    })
  );
}

function renderPostCoupon() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/events/evt-1/post"]}>
        <Routes>
          <Route path="/events/:id/post" element={<PostCoupon />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("PostCoupon", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows validation errors when submitting an empty form", async () => {
    mockApi();
    renderPostCoupon();
    fireEvent.click(await screen.findByRole("button", { name: /post coupon/i }));
    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(screen.getByText(/valid bangladesh phone number/i)).toBeInTheDocument();
  });

  it("filters wanted-hall options to the same gender as the selected own hall", async () => {
    mockApi();
    renderPostCoupon();

    const ownHallSelect = await screen.findByLabelText(/your hall/i);
    await screen.findByText("Male Hall 1"); // wait for hall options to load before selecting
    fireEvent.change(ownHallSelect, { target: { value: "hall-male-1" } });

    const wantedHallList = await screen.findByTestId("wanted-hall-options");
    await waitFor(() => expect(within(wantedHallList).getByText("Male Hall 2")).toBeInTheDocument());
    expect(within(wantedHallList).queryByText("Female Hall 1")).not.toBeInTheDocument();
  });

  it("shows matching entries right after a successful post", async () => {
    mockApi({ matches: [matchEntry] });
    renderPostCoupon();

    fireEvent.change(await screen.findByLabelText(/your name/i), { target: { value: "Poster" } });
    fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: "01712345678" } });
    fireEvent.change(screen.getByLabelText(/^batch$/i), { target: { value: "47" } });
    fireEvent.change(screen.getByLabelText(/department/i), { target: { value: "dept-1" } });
    await screen.findByText("Male Hall 1");
    fireEvent.change(screen.getByLabelText(/your hall/i), { target: { value: "hall-male-1" } });
    const wantedHallList = await screen.findByTestId("wanted-hall-options");
    fireEvent.click(within(wantedHallList).getByLabelText("Male Hall 2"));
    fireEvent.change(screen.getByLabelText(/pin/i), { target: { value: "1234" } });

    fireEvent.click(screen.getByRole("button", { name: /post coupon/i }));

    await screen.findByText("Your coupon is posted!");
    expect(await screen.findByText("Matchy McMatchface", { exact: false })).toBeInTheDocument();
  });

  it("shows an empty-matches message when nobody matches yet", async () => {
    mockApi({ matches: [] });
    renderPostCoupon();

    fireEvent.change(await screen.findByLabelText(/your name/i), { target: { value: "Poster" } });
    fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: "01712345678" } });
    fireEvent.change(screen.getByLabelText(/^batch$/i), { target: { value: "47" } });
    fireEvent.change(screen.getByLabelText(/department/i), { target: { value: "dept-1" } });
    await screen.findByText("Male Hall 1");
    fireEvent.change(screen.getByLabelText(/your hall/i), { target: { value: "hall-male-1" } });
    const wantedHallList = await screen.findByTestId("wanted-hall-options");
    fireEvent.click(within(wantedHallList).getByLabelText("Male Hall 2"));
    fireEvent.change(screen.getByLabelText(/pin/i), { target: { value: "1234" } });

    fireEvent.click(screen.getByRole("button", { name: /post coupon/i }));

    await screen.findByText("Your coupon is posted!");
    expect(await screen.findByText(/no one matches your swap yet/i)).toBeInTheDocument();
  });
});
