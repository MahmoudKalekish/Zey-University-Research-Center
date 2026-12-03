import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResearcherPublicationDraft } from "./ResearcherPublicationDraft";
import { api, ApiError } from "../services/api";
vi.mock("../services/api", async (load) => ({
  ...(await load<object>()),
  api: vi.fn(),
}));
vi.mock("../auth/AuthContext", () => {
  const user = { role: "RESEARCHER", firstName: "Karim" };
  return { useAuth: () => ({ user, loading: false }) };
});
vi.mock("../components/Toast", () => ({
  useToast: () => ({ success: vi.fn() }),
}));
const paper = {
  id: "paper",
  slug: "paper",
  title: "Paper",
  abstract: "Long enough abstract for a research paper",
  venue: "ZURC",
  keywords: [],
  publicationDate: "2026-10-01",
  type: "REPORT",
  workflowStatus: "READY_FOR_REVIEW",
};
function show(path = "/researcher/publications/new") {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/researcher"
          element={<h1>Researcher workspace home</h1>}
        />
        <Route
          path="/researcher/publications/new"
          element={<ResearcherPublicationDraft />}
        />
        <Route
          path="/researcher/publications/:id"
          element={<ResearcherPublicationDraft />}
        />
      </Routes>
    </MemoryRouter>,
  );
}
beforeEach(() => {
  vi.mocked(api).mockReset();
});
describe("researcher draft editor", () => {
  it("creates a draft with author assignment controlled by the server", async () => {
    vi.mocked(api).mockImplementation(async (path) =>
      path === "/areas"
        ? [{ id: "area", name: "Digital Health" }]
        : { ...paper, workflowStatus: "DRAFT" },
    );
    show();
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "New research" },
    });
    fireEvent.change(screen.getByLabelText(/Short description/), {
      target: { value: "This study tests a campus sensing method." },
    });
    fireEvent.change(
      screen.getByLabelText("Journal, conference, or publishing institution"),
      {
        target: { value: "ZURC" },
      },
    );
    await screen.findByRole("option", { name: "Digital Health" });
    fireEvent.change(screen.getByLabelText("Primary research area"), {
      target: { value: "area" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith(
        "/researcher/publications",
        expect.objectContaining({ method: "POST" }),
      ),
    );
    const body = JSON.parse(
      vi.mocked(api).mock.calls.find(([, init]) => init?.method === "POST")?.[1]
        ?.body as string,
    );
    expect(body.areaIds).toEqual(["area"]);
    expect(body.keywords).toEqual([]);
    expect(screen.queryByLabelText(/Keywords/)).toBeNull();
    expect(body.authorIds).toBeUndefined();
    expect(body.workflowStatus).toBeUndefined();
    expect(
      await screen.findByRole("heading", { name: "Document and review" }),
    ).toBeTruthy();
  });
  it.each(["2024", "2024-02-29"])(
    "applies DOI preview only on confirmation and preserves date precision (%s)",
    async (publicationDate) => {
      vi.mocked(api).mockImplementation(async (path) =>
        path.startsWith("/identifiers/doi?")
          ? {
              doi: "10.1000/test",
              title: "Crossref title",
              abstract: "Crossref sourced abstract long enough",
              venue: "Crossref journal",
              publicationDate,
              externalUrl: "https://doi.org/10.1000/test",
            }
          : [],
      );
      show();
      fireEvent.change(screen.getByLabelText("Title"), {
        target: { value: "My existing title" },
      });
      const originalDate = (
        screen.getByLabelText("Publication date") as HTMLInputElement
      ).value;
      fireEvent.change(screen.getByLabelText("DOI for metadata lookup"), {
        target: { value: "10.1000/test" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Look up DOI" }));
      await screen.findByText("Crossref title");
      expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe(
        "My existing title",
      );
      fireEvent.click(screen.getByRole("button", { name: "Apply metadata" }));
      expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe(
        "Crossref title",
      );
      expect(
        (screen.getByLabelText("DOI (optional)") as HTMLInputElement).value,
      ).toBe("10.1000/test");
      expect(
        (screen.getByLabelText("Publication date") as HTMLInputElement).value,
      ).toBe(publicationDate.length === 10 ? publicationDate : originalDate);
      expect(screen.queryByLabelText(/Keywords/)).toBeNull();
    },
  );
  it("saves DOI edits without overwriting hidden historical keywords", async () => {
    vi.mocked(api).mockImplementation(async (path, init) => {
      if (path === "/areas") return [{ id: "area", name: "Digital Health" }];
      if (path.endsWith("/document/status")) return { status: "MISSING" };
      if (init?.method === "PUT") return { ...paper, workflowStatus: "DRAFT" };
      return {
        ...paper,
        workflowStatus: "DRAFT",
        doi: "10.1000/old",
        keywords: ["legacy keyword"],
        areas: [{ area: { id: "area" } }],
      };
    });
    show("/researcher/publications/paper");
    fireEvent.change(await screen.findByLabelText("DOI (optional)"), {
      target: { value: "10.1000/new" },
    });
    expect(screen.queryByLabelText(/Keywords/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith(
        "/researcher/publications/paper",
        expect.objectContaining({ method: "PUT" }),
      ),
    );
    const body = JSON.parse(
      vi.mocked(api).mock.calls.find(([, init]) => init?.method === "PUT")?.[1]
        ?.body as string,
    );
    expect(body).toMatchObject({ areaIds: ["area"], doi: "10.1000/new" });
    expect(body.keywords).toBeUndefined();
  });
  it.each([true, false])(
    "returns to the workspace only on successful submission (%s)",
    async (success) => {
      vi.mocked(api).mockImplementation(async (path) => {
        if (path === "/areas") return [];
        if (path.endsWith("/document/status"))
          return {
            status: "READY",
            originalName: "paper.pdf",
            pageCount: 2,
            sizeBytes: 1024,
          };
        if (path.endsWith("/submit")) {
          if (!success)
            throw new ApiError("Please choose a research area.", 422);
          return paper;
        }
        return { ...paper, workflowStatus: "DRAFT" };
      });
      show("/researcher/publications/paper");
      await screen.findByText("paper.pdf");
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.click(
        screen.getByRole("button", { name: "Submit for review" }),
      );
      if (success) {
        expect(
          await screen.findByRole("heading", {
            name: "Researcher workspace home",
          }),
        ).toBeTruthy();
      } else {
        expect((await screen.findByRole("alert")).textContent).toContain(
          "Please choose a research area.",
        );
        expect(
          screen.queryByRole("heading", { name: "Researcher workspace home" }),
        ).toBeNull();
      }
    },
  );
  it("locks metadata after submission", async () => {
    vi.mocked(api).mockImplementation(async (path) =>
      path === "/areas"
        ? []
        : path.endsWith("/document/status")
          ? {
              status: "READY",
              originalName: "paper.pdf",
              pageCount: 2,
              sizeBytes: 1024,
            }
          : paper,
    );
    show("/researcher/publications/paper");
    expect(
      (await screen.findByLabelText("Title")).closest("fieldset"),
    ).toHaveProperty("disabled", true);
    expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
    expect(await screen.findByText("paper.pdf")).toBeTruthy();
  });
  it("shows non-author authorization failures", async () => {
    vi.mocked(api).mockImplementation(async () => {
      throw new ApiError("You may only manage publications you author", 403);
    });
    show("/researcher/publications/other");
    await waitFor(() =>
      expect(screen.queryByText(/You may only/)).not.toBeNull(),
    );
    expect(screen.getByRole("alert").textContent).toContain("author");
  });
});
