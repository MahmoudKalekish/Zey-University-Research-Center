import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AuthPage } from "./Auth";
const register = vi.fn().mockResolvedValue(undefined);
vi.mock("../auth/AuthContext", () => ({ useAuth: () => ({ register, login: vi.fn() }) }));
vi.mock("../components/Toast", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
describe("account entry", () => {
  it("asks the new user to verify email instead of navigating into the site", async () => {
    render(<MemoryRouter><AuthPage register /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("First name"), { target: { value: "Test" } });
    fireEvent.change(screen.getByLabelText("Last name"), { target: { value: "User" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "test@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Research123!" } });
    fireEvent.submit(screen.getByRole("button", { name: "Create my account" }).closest("form")!);
    await waitFor(() => expect(screen.getByText("Check your email")).toBeTruthy());
    expect(localStorage.getItem("token")).toBeNull();
  });
  it("accepts researcher numbers in the login field", () => {
    render(<MemoryRouter><AuthPage /></MemoryRouter>);
    expect(screen.getByLabelText("Email address or researcher ID").getAttribute("type")).toBe("text");
  });
});
