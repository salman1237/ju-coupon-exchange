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

function mockApi() {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.includes("/halls")) return Promise.resolve({ ok: true, status: 200, json: async () => halls });
      if (url.includes("/departments")) return Promise.resolve({ ok: true, status: 200, json: async () => departments });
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
});
