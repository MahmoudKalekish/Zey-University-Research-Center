import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Areas, Projects, Publications } from "./ListPages";
vi.mock("../hooks/useFetch", () => ({
  useFetch: (path: string) => ({
    data:
      path === "/areas"
        ? [
            {
              id: "health",
              slug: "digital-health",
              name: "Digital health",
              description: "Health research",
            },
          ]
        : { items: [], meta: { page: 1, pages: 0 } },
    loading: false,
  }),
}));
afterEach(() => vi.useRealTimers());
describe("public catalogue filters", () => {
  it("offers every publication type and dynamically includes the current and selected historical year", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2031-06-01"));
    render(
      <MemoryRouter initialEntries={["/publications?year=1850"]}>
        <Publications />
      </MemoryRouter>,
    );
    for (const name of [
      "Journal article",
      "Conference paper",
      "Book chapter",
      "Thesis",
      "Report",
      "Dataset",
      "2031",
      "1850",
    ])
      expect(screen.getByRole("option", { name })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Year"), {
      target: { value: "2031" },
    });
    expect(screen.getByLabelText("Year")).toHaveProperty("value", "2031");
  });
  it("offers every project status", () => {
    render(
      <MemoryRouter>
        <Projects />
      </MemoryRouter>,
    );
    for (const name of ["Planned", "Active", "Completed", "Suspended"])
      expect(screen.getByRole("option", { name })).toBeTruthy();
  });
  it("links an area to its filtered publications and avoids a hardcoded area count", () => {
    render(
      <MemoryRouter>
        <Areas />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: /Digital health/ }).getAttribute("href"),
    ).toBe("/publications?area=digital-health");
    expect(screen.queryByText(/Five complementary/)).toBeNull();
  });
});
