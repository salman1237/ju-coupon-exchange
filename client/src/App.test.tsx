import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App";

function renderApp(initialEntries: string[] = ["/"]) {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("App", () => {
  it("renders the home heading at /", () => {
    renderApp(["/"]);
    expect(screen.getByText("JU Coupon Exchange")).toBeInTheDocument();
  });

  it("renders the admin login form at /admin/login", () => {
    renderApp(["/admin/login"]);
    expect(screen.getByRole("heading", { name: "Admin login" })).toBeInTheDocument();
  });
});
