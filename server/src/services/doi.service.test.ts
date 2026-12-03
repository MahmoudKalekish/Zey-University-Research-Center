import { afterEach, describe, expect, it, vi } from "vitest";
import { lookupDoi } from "./doi.service.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const response = (message: unknown) =>
  new Response(JSON.stringify({ status: "ok", message }), {
    headers: { "content-type": "application/json" },
  });
describe("Crossref DOI metadata preview", () => {
  it("normalizes input, uses only fixed Crossref host, and returns minimal plain metadata", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        response({
          DOI: "10.1000/Test",
          title: ["A <i>title</i>"],
          abstract: "<jats:p>Abstract &amp; text</jats:p>",
          "container-title": ["Journal"],
          published: { "date-parts": [[2024, 2, 29]] },
          URL: "http://evil.test",
          author: [{ given: "Markus", family: "Aspelmeyer" }],
        }),
      );
    vi.stubGlobal("fetch", fetcher);
    await expect(lookupDoi("https://doi.org/10.1000/TEST")).resolves.toEqual({
      doi: "10.1000/test",
      title: "A title",
      abstract: "Abstract & text",
      venue: "Journal",
      publicationDate: "2024-02-29",
      contributorNames: ["Markus Aspelmeyer"],
      externalUrl: "https://doi.org/10.1000/test",
    });
    expect(fetcher).toHaveBeenCalledWith(
      "https://api.crossref.org/works/10.1000%2Ftest",
      expect.objectContaining({
        redirect: "error",
        signal: expect.any(AbortSignal),
      }),
    );
  });
  it("retains missing fields and partial dates without inventing values", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(response({ published: { "date-parts": [[2024]] } })),
    );
    await expect(lookupDoi("10.1000/test")).resolves.toEqual({
      doi: "10.1000/test",
      externalUrl: "https://doi.org/10.1000/test",
      publicationDate: "2024",
    });
  });
  it("explains Crossref absence without asserting that the DOI is invalid", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 404 })),
    );
    await expect(lookupDoi("10.1000/test")).rejects.toMatchObject({
      status: 404,
      message: expect.stringContaining("Crossref"),
    });
  });
  it.each([429, 500, 302])(
    "returns retryable unavailability for upstream %s",
    async (status) => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(new Response(null, { status })),
      );
      await expect(lookupDoi("10.1000/test")).rejects.toMatchObject({
        status: 503,
      });
    },
  );
  it("rejects malformed upstream metadata", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(null)));
    await expect(lookupDoi("10.1000/test")).rejects.toMatchObject({
      status: 503,
    });
  });
  it("aborts stalled upstream requests and returns useful unavailability", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url, options: RequestInit) =>
          new Promise((_resolve, reject) =>
            options.signal!.addEventListener("abort", () =>
              reject(new Error("aborted")),
            ),
          ),
      ),
    );
    const result = lookupDoi("10.1000/test").catch((error) => error);
    await vi.advanceTimersByTimeAsync(10000);
    expect(await result).toMatchObject({
      status: 503,
      message: expect.stringMatching(/timed out/i),
    });
  });
  it("encodes DOI punctuation safely in resolver links and never invents an invalid date", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          response({ published: { "date-parts": [[2023, 2, 29]] } }),
        ),
    );
    await expect(lookupDoi("10.1000/a?x#y")).resolves.toEqual({
      doi: "10.1000/a?x#y",
      externalUrl: "https://doi.org/10.1000/a%3Fx%23y",
    });
  });
  it("rejects unsafe input before networking", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    await expect(lookupDoi("http://127.0.0.1/private")).rejects.toMatchObject({
      status: 422,
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("DOI date completeness", () => {
  it("uses a full publication date when the preferred field contains only a year", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response({
      published: { "date-parts": [[2009]] },
      "published-print": { "date-parts": [[2009, 1]] },
      "published-online": { "date-parts": [[2008, 12, 21]] },
    })));
    expect((await lookupDoi("10.1038/nphys1170")).publicationDate).toBe("2008-12-21");
  });
  it("retains month precision and does not invent the first day for month-only source dates", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response({ published: { "date-parts": [[2009, 1]] } })));
    expect((await lookupDoi("10.1038/nphys1170")).publicationDate).toBe("2009-01");
  });
});
