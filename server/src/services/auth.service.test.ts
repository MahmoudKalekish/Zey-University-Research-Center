import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  researcher: { findUnique: vi.fn() },
  emailVerification: { updateMany: vi.fn(), create: vi.fn(), findUnique: vi.fn() },
  mailMessage: { create: vi.fn() },
  $transaction: vi.fn(),
  $queryRaw: vi.fn(),
}));
vi.mock("../config/db.js", () => ({ prisma: db }));
import * as auth from "./auth.service.js";
const account = { id: "user", email: "test@example.com", firstName: "Test", lastName: "Person", role: "RESEARCHER", active: true, emailVerifiedAt: new Date(), researcher: { researcherNumber: "ZURC-R-000001", active: true } };
beforeEach(async () => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation((fn) => fn(db));
  db.user.findUnique.mockResolvedValue(null);
  db.user.create.mockResolvedValue({ ...account, role: "VISITOR", emailVerifiedAt: null });
  db.emailVerification.updateMany.mockResolvedValue({ count: 1 });
});
describe("account ownership", () => {
  it("normalizes email before duplicate lookup and never replaces another password", async () => {
    db.user.findUnique.mockResolvedValue(account);
    await expect(auth.register({ firstName: "Other", lastName: "Person", email: " TEST@Example.com ", password: "Other123!" })).rejects.toMatchObject({ status: 409 });
    expect(db.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { email: "test@example.com" } }));
    expect(db.user.create).not.toHaveBeenCalled();
  });
  it("creates an unverified visitor and queues verification without returning a session", async () => {
    const result = await auth.register({ firstName: "Test", lastName: "Person", email: "test@example.com", password: "Research123!" });
    expect(result).not.toHaveProperty("token");
    expect(result).toHaveProperty("verificationRequired", true);
    expect(db.emailVerification.create).toHaveBeenCalled();
    expect(db.mailMessage.create).toHaveBeenCalled();
  });
  it("rejects an unverified account even with the correct password", async () => {
    db.user.findUnique.mockResolvedValue({ ...account, passwordHash: await bcrypt.hash("Research123!", 4), emailVerifiedAt: null });
    await expect(auth.login(account.email, "Research123!")).rejects.toMatchObject({ status: 403 });
  });
  it("resolves a researcher number through its linked account and still checks the password", async () => {
    const user = { ...account, passwordHash: await bcrypt.hash("Research123!", 4) };
    db.researcher.findUnique.mockResolvedValue({ active: true, user });
    expect(await auth.login("zurc-r-000001", "Research123!")).toHaveProperty("token");
    await expect(auth.login("ZURC-R-000001", "Wrong123!")).rejects.toMatchObject({ status: 401 });
  });
  it("rejects an expired verification token", async () => {
    db.emailVerification.findUnique.mockResolvedValue({ id: "v", userId: account.id, email: account.email, expiresAt: new Date(0), consumedAt: null });
    await expect(auth.verifyEmail("a".repeat(64))).rejects.toMatchObject({ status: 400 });
    expect(db.user.update).not.toHaveBeenCalled();
  });
  it("atomically consumes verification once and binds it to the same account email", async () => {
    db.emailVerification.findUnique.mockResolvedValue({ id: "v", userId: account.id, email: account.email, expiresAt: new Date(Date.now()+60000), consumedAt: null });
    db.user.findUnique.mockResolvedValue(account);
    db.user.update.mockResolvedValue(account);
    await auth.verifyEmail("b".repeat(64));
    expect(db.emailVerification.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ consumedAt: null }) }));
    expect(db.user.update).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: account.id, email: account.email }) }));
    db.emailVerification.updateMany.mockResolvedValue({ count: 0 });
    await expect(auth.verifyEmail("b".repeat(64))).rejects.toMatchObject({ status: 400 });
  });
});
