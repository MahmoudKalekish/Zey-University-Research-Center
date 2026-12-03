import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogManagement } from "./CatalogManagement";
import { api, ApiError } from "../services/api";
vi.mock("../services/api", async (load) => ({
  ...(await load<object>()),
  api: vi.fn(),
}));
const institution = {
  id: "uni",
  kind: "INSTITUTION",
  value: "Zey University",
  parentId: null,
  active: true,
};
const department = {
  id: "dep",
  kind: "DEPARTMENT",
  value: "Engineering",
  parentId: "uni",
  active: true,
};
const topic = {
  id: "topic",
  kind: "TOPIC",
  value: "Health",
  parentId: null,
  active: false,
};
beforeEach(() => {
  vi.mocked(api)
    .mockReset()
    .mockResolvedValue([institution, department, topic]);
});
describe("managed catalogue administration", () => {
  it("loads entries, filters by kind, and creates a department under an institution", async () => {
    render(<CatalogManagement />);
    await screen.findByText("Zey University");
    fireEvent.change(screen.getByLabelText("Catalogue kind"), {
      target: { value: "DEPARTMENT" },
    });
    expect(screen.getByText("Engineering")).toBeTruthy();
    expect(screen.queryByText("Health")).toBeNull();
    fireEvent.change(screen.getByLabelText("Option value"), {
      target: { value: "  Computer science  " },
    });
    const save = screen.getByRole("button", { name: "Add option" });
    expect(save).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Parent institution"), {
      target: { value: "uni" },
    });
    fireEvent.click(save);
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith(
        "/admin/catalog-options",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            kind: "DEPARTMENT",
            value: "Computer science",
            parentId: "uni",
            active: true,
          }),
        }),
      ),
    );
    expect(await screen.findByRole("status")).toHaveProperty(
      "textContent",
      "Option added.",
    );
  });
  it("edits an option and retires it through PUT", async () => {
    render(<CatalogManagement />);
    await screen.findByText("Zey University");
    fireEvent.click(
      screen.getByRole("button", { name: "Edit Zey University" }),
    );
    fireEvent.change(screen.getByLabelText("Option value"), {
      target: { value: "Zey Institute" },
    });
    fireEvent.click(screen.getByLabelText("Active"));
    fireEvent.click(screen.getByRole("button", { name: "Save option" }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith(
        "/admin/catalog-options/uni",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({
            value: "Zey Institute",
            parentId: null,
            active: false,
          }),
        }),
      ),
    );
    expect(await screen.findByRole("status")).toHaveProperty(
      "textContent",
      "Option updated.",
    );
  });
  it("shows delete conflicts without announcing success", async () => {
    vi.mocked(api).mockImplementation(async (_path, init) => {
      if (init?.method === "DELETE")
        throw new ApiError("This option is in use. Retire it instead.", 409);
      return [institution];
    });
    render(<CatalogManagement />);
    await screen.findByText("Zey University");
    fireEvent.click(
      screen.getByRole("button", { name: "Delete Zey University" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "This option is in use. Retire it instead.",
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("Zey University")).toBeTruthy();
  });
  it("deletes an unused option only after confirmation and reloads the list", async () => {
    vi.mocked(api)
      .mockResolvedValueOnce([institution])
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce([]);
    render(<CatalogManagement />);
    await screen.findByText("Zey University");
    fireEvent.click(
      screen.getByRole("button", { name: "Delete Zey University" }),
    );
    expect(api).not.toHaveBeenCalledWith(
      "/admin/catalog-options/uni",
      expect.objectContaining({ method: "DELETE" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    await waitFor(() =>
      expect(screen.queryByText("Zey University")).toBeNull(),
    );
    expect(screen.getByRole("status")).toHaveProperty(
      "textContent",
      "Option deleted.",
    );
  });
  it("shows loading failure and permits retry", async () => {
    vi.mocked(api).mockRejectedValueOnce(new Error("Could not load catalogue"));
    render(<CatalogManagement />);
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "Could not load catalogue",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry loading" }));
    expect(await screen.findByText("Zey University")).toBeTruthy();
  });
});

it("keeps entered values and exposes save failures without success", async () => {
  vi.mocked(api).mockImplementation(async (_path, init) => {
    if (init?.method === "POST")
      throw new ApiError("An option with this value already exists.", 409);
    return [institution];
  });
  render(<CatalogManagement />);
  await screen.findByText("Zey University");
  fireEvent.change(screen.getByLabelText("Option value"), {
    target: { value: "Zey University" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add option" }));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "An option with this value already exists.",
  );
  expect(screen.getByLabelText("Option value")).toHaveProperty(
    "value",
    "Zey University",
  );
  expect(screen.queryByRole("status")).toBeNull();
});
