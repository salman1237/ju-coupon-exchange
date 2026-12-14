import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Home from "./Home";

function renderHome() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("Home", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders active events from the public events endpoint", async () => {
    mockFetch([{ id: "evt-1", name: "Pohela Boishakh Feast", description: "Spring feast", feastDate: null }]);
    renderHome();
    await waitFor(() => expect(screen.getByText("Pohela Boishakh Feast")).toBeInTheDocument());
  });

  it("shows an empty state when there are no active events", async () => {
    mockFetch([]);
    renderHome();
    await waitFor(() => expect(screen.getByText(/no active events/i)).toBeInTheDocument());
  });
});

function mockFetch(data: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => data })
  );
}
