import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogSelect } from "./CatalogSelect";
import { useFetch } from "../hooks/useFetch";
vi.mock("../hooks/useFetch", () => ({ useFetch: vi.fn() }));
const options = [
  { id: "actual-center-id", kind: "INSTITUTION", value: "Zey University Research Center", parentId: null, active: true },
  { id: "actual-lu-id", kind: "INSTITUTION", value: "Lebanese University", parentId: null, active: true },
  { id: "center-cs", kind: "DEPARTMENT", value: "Computer Science", parentId: "actual-center-id", active: true },
  { id: "lu-cs", kind: "DEPARTMENT", value: "Computer Science", parentId: "actual-lu-id", active: true },
  { id: "center-program", kind: "DEPARTMENT", value: "Master of Data Science", parentId: "actual-center-id", active: true },
];
beforeEach(() => {
  vi.mocked(useFetch).mockReturnValue({ data: options, loading: false, error: "" });
});
describe("institution-linked department choices", () => {
  it("asks for an institution before reporting any missing departments", () => {
    render(<CatalogSelect kind="DEPARTMENT" value="" onChange={vi.fn()} />);
    expect(screen.getByRole("combobox")).toHaveProperty("disabled", true);
    expect(screen.getByText("Select an institution first")).toBeTruthy();
    expect(screen.queryByText(/No departments or programs/)).toBeNull();
  });
  it("loads departments and programs using the selected institution's actual ID", () => {
    render(<CatalogSelect kind="DEPARTMENT" parentValue="Zey University Research Center" value="" onChange={vi.fn()} />);
    expect(screen.getByRole("combobox")).toHaveProperty("disabled", false);
    expect(screen.getAllByRole("option", { name: "Computer Science" })).toHaveLength(1);
    expect(screen.getByRole("option", { name: "Master of Data Science" })).toBeTruthy();
  });
  it("does not mix another institution's programs into the list", () => {
    render(<CatalogSelect kind="DEPARTMENT" parentValue="Lebanese University" value="" onChange={vi.fn()} />);
    expect(screen.getByRole("option", { name: "Computer Science" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Master of Data Science" })).toBeNull();
  });
});
