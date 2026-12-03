import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MailQueue } from "./MailQueue";
afterEach(() => vi.unstubAllGlobals());
const base = {
  to: "reader@example.test",
  attempts: 0,
  sentAt: null,
  lastError: null,
  createdAt: "2026-12-03T10:00:00Z",
  availableAt: "2026-12-03T10:00:00Z",
};
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
describe("administrator mail queue", () => {
  it("shows delivery states and permits retries only for unsent failures", async () => {
    const messages = [
      { ...base, id: "queued", subject: "Queued message" },
      { ...base, id: "retrying", subject: "Retrying message", attempts: 2 },
      {
        ...base,
        id: "failed",
        subject: "Failed message",
        attempts: 8,
        lastError: "Email delivery failed.",
      },
      {
        ...base,
        id: "sent",
        subject: "Sent message",
        sentAt: "2026-12-03T10:01:00Z",
      },
    ];
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response(messages))
      .mockResolvedValueOnce(response({ message: "Email queued for retry." }))
      .mockResolvedValueOnce(
        response(
          messages.map((item) =>
            item.id === "failed"
              ? { ...item, attempts: 0, lastError: null }
              : item,
          ),
        ),
      );
    vi.stubGlobal("fetch", fetcher);
    render(<MailQueue />);
    await screen.findByText("Failed message");
    for (const status of ["Queued", "Retrying", "Failed", "Sent"])
      expect(screen.getByText(status)).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Retry delivery" }),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Retry delivery" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Retry delivery" }),
      ).toBeNull(),
    );
    expect(fetcher).toHaveBeenCalledWith(
      expect.stringContaining("/admin/mail-queue/failed/retry"),
      expect.objectContaining({ method: "POST" }),
    );
    expect(
      within(screen.getByText("Failed message").closest("tr")!).getByText(
        "Queued",
      ),
    ).toBeTruthy();
  });
  it("shows loading failures and can reload", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(response({ message: "Queue unavailable" }, 503))
        .mockResolvedValueOnce(response([])),
    );
    render(<MailQueue />);
    expect(screen.getByText("Loading mail queue…")).toBeTruthy();
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Queue unavailable",
    );
    fireEvent.click(screen.getByRole("button", { name: "Refresh queue" }));
    expect(await screen.findByText("No queued mail messages.")).toBeTruthy();
  });
  it("reports concurrent retry rejection without claiming delivery or queued success", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          response([
            {
              ...base,
              id: "failed",
              subject: "Failed message",
              attempts: 8,
              lastError: "Email delivery failed.",
            },
          ]),
        )
        .mockResolvedValueOnce(
          response({ message: "Message is no longer failed." }, 409),
        ),
    );
    render(<MailQueue />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Retry delivery" }),
    );
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Message is no longer failed.",
    );
    expect(screen.queryByRole("status")).toBeNull();
  });
});
