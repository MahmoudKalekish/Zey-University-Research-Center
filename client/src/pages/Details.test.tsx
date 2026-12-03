import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ResearcherDetail, PublicationDetail } from "./Details";
import { useFetch } from "../hooks/useFetch";
vi.mock("../hooks/useFetch", () => ({ useFetch: vi.fn() }));
vi.mock("../auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("../components/PublicationSummary", () => ({
  PublicationSummary: () => null,
}));

describe("scholarly identifier links", () => {
  it("links optional researcher ORCID as self-reported", () => {
    vi.mocked(useFetch).mockReturnValue({
      loading: false,
      error: "",
      data: {
        name: "Researcher",
        position: "Professor",
        affiliation: "University",
        biography: "Biography",
        interests: [],
        areas: [],
        projects: [],
        publications: [],
        orcid: "0000-0002-1825-0097",
      },
      refetch: vi.fn(),
    } as never);
    render(
      <MemoryRouter>
        <ResearcherDetail />
      </MemoryRouter>,
    );
    expect(
      screen
        .getByRole("link", { name: "0000-0002-1825-0097" })
        .getAttribute("href"),
    ).toBe("https://orcid.org/0000-0002-1825-0097");
    expect(screen.getByText(/self-reported/i)).toBeTruthy();
  });
  it("uses the official DOI resolver and encodes punctuation", () => {
    vi.mocked(useFetch).mockReturnValue({
      loading: false,
      error: "",
      data: {
        title: "Publication",
        type: "REPORT",
        authors: [],
        keywords: [],
        venue: "Journal",
        publicationDate: "2024-01-01",
        doi: "10.1000/ABC?x#y",
      },
      refetch: vi.fn(),
    } as never);
    render(
      <MemoryRouter>
        <PublicationDetail />
      </MemoryRouter>,
    );
    expect(
      screen
        .getByRole("link", { name: "10.1000/ABC?x#y" })
        .getAttribute("href"),
    ).toBe("https://doi.org/10.1000%2Fabc%3Fx%23y");
  });
});
