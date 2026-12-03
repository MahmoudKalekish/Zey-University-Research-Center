import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DoiLookup } from "./DoiLookup";

afterEach(() => vi.unstubAllGlobals());
const metadata = {
  doi: "10.1000/test",
  title: "Sourced title",
  abstract: "Sourced abstract",
  venue: "Journal",
  publicationDate: "2024",
  externalUrl: "https://doi.org/10.1000/test",
};
describe("DOI metadata preview", () => {
  it("previews metadata and applies only after explicit confirmation", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(metadata)));
    vi.stubGlobal("fetch", fetcher);
    const onApply = vi.fn();
    render(<DoiLookup initialDoi="10.1000/test" onApply={onApply} />);
    fireEvent.click(screen.getByRole("button", { name: "Look up DOI" }));
    await screen.findByText("Sourced title");
    expect(screen.getByText("2024")).toBeTruthy();
    expect(onApply).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledWith(
      expect.stringContaining("/identifiers/doi?doi=10.1000%2Ftest"),
      expect.anything(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Apply metadata" }));
    expect(onApply).toHaveBeenCalledWith(metadata);
  });
  it("shows actionable upstream failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ message: "No metadata was found in Crossref." }),
            { status: 404 },
          ),
        ),
    );
    render(<DoiLookup initialDoi="10.1000/test" onApply={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Look up DOI" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "No metadata was found in Crossref.",
    );
    expect(screen.queryByRole("button", { name: "Apply metadata" })).toBeNull();
  });
  it("discards stale responses after the DOI changes", async () => {
    let complete!: (value: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            complete = resolve;
          }),
      ),
    );
    render(<DoiLookup initialDoi="10.1000/test" onApply={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Look up DOI" }));
    fireEvent.change(screen.getByLabelText("DOI for metadata lookup"), {
      target: { value: "10.1000/other" },
    });
    complete(new Response(JSON.stringify(metadata)));
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Look up DOI",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    expect(screen.queryByText("Sourced title")).toBeNull();
  });
});

it("explains the missing abstract and month-only date in the supplied DOI", async () => {
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response(JSON.stringify({doi:"10.1038/nphys1170",title:"Measured measurement",venue:"Nature Physics",publicationDate:"2009-01",externalUrl:"https://doi.org/10.1038/nphys1170"}))));
  render(<DoiLookup initialDoi="10.1038/nphys1170" onApply={vi.fn()} />);
  fireEvent.click(screen.getByRole("button",{name:"Look up DOI"}));
  await screen.findByText("Measured measurement");
  expect(screen.getByText(/Crossref did not provide an abstract/)).toBeTruthy();
  expect(screen.getByText(/month and year/)).toBeTruthy();
});
