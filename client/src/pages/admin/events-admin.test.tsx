import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminEvents from "./AdminEvents";

function renderWithClient() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AdminEvents />
    </QueryClientProvider>
  );
}

describe("AdminEvents", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [],
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the create-event form and the events heading", async () => {
    renderWithClient();
    expect(screen.getByRole("heading", { name: "Events" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/pohela boishakh/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("No events yet.")).toBeInTheDocument());
  });

  it("shows a validation error when submitting an empty event name", async () => {
    renderWithClient();
    fireEvent.click(screen.getByRole("button", { name: /create event/i }));
    expect(await screen.findByText("Name is required")).toBeInTheDocument();
  });
});
