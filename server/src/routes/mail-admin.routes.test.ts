import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import type { Server } from "node:http";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { mailAdminRouter } from "./mail-admin.routes.js";
import { errorHandler } from "../middleware/errors.js";
import { env } from "../config/env.js";
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  mailMessage: { findMany: vi.fn(), updateMany: vi.fn() },
}));
vi.mock("../config/db.js", () => ({ prisma: db }));
const token = jwt.sign({ id: "admin" }, env.JWT_SECRET);
const app = express();
app.use(express.json());
app.use("/admin", mailAdminRouter);
app.use(errorHandler);
let server: Server;
beforeAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, "127.0.0.1", (error?: Error) =>
      error ? reject(error) : resolve(),
    );
    server.once("error", reject);
  });
});
afterAll(async () => {
  if (server?.listening)
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
});
beforeEach(() => {
  vi.resetAllMocks();
  db.user.findUnique.mockResolvedValue({
    id: "admin",
    email: "admin@example.test",
    role: "ADMIN",
    active: true,
    emailVerifiedAt: new Date(),
  });
  db.mailMessage.findMany.mockResolvedValue([]);
});
describe("mail queue administration", () => {
  it("requires a verified administrator for listing and retries", async () => {
    for (const method of ["get", "post"] as const) {
      const path =
        method === "get" ? "/admin/mail-queue" : "/admin/mail-queue/mail/retry";
      await request(server)[method](path).expect(401);
      db.user.findUnique.mockResolvedValue({
        id: "visitor",
        role: "VISITOR",
        active: true,
        emailVerifiedAt: new Date(),
      });
      const forbidden = request(server)[method](path);
      await forbidden.set("Authorization", `Bearer ${token}`).expect(403);
    }
    expect(db.mailMessage.findMany).not.toHaveBeenCalled();
    expect(db.mailMessage.updateMany).not.toHaveBeenCalled();
  });
  it("returns bounded newest safe fields without bodies or verification links", async () => {
    db.mailMessage.findMany.mockResolvedValue([
      {
        id: "mail",
        to: "reader@example.test",
        subject: "Verify email",
        text: "https://site.test/verify?token=SECRET",
        attempts: 1,
        availableAt: new Date(),
        sentAt: null,
        lastError: "Email delivery failed.",
        createdAt: new Date(),
        internalSecret: "SECRET",
      },
    ]);
    const result = await request(server)
      .get("/admin/mail-queue")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(result.body[0]).toMatchObject({
      id: "mail",
      to: "reader@example.test",
      attempts: 1,
    });
    expect(result.body[0]).not.toHaveProperty("text");
    expect(JSON.stringify(result.body)).not.toContain("SECRET");
    expect(db.mailMessage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 100,
        orderBy: { createdAt: "desc" },
        select: expect.objectContaining({ id: true, lastError: true }),
      }),
    );
    expect(
      db.mailMessage.findMany.mock.calls[0]?.[0].select.text,
    ).toBeUndefined();
  });
  it("atomically retries only failed unsent messages and excludes in-flight claims", async () => {
    db.mailMessage.updateMany.mockResolvedValue({ count: 1 });
    await request(server)
      .post("/admin/mail-queue/mail/retry")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(db.mailMessage.updateMany).toHaveBeenCalledWith({
      where: {
        id: "mail",
        sentAt: null,
        attempts: { gt: 0 },
        lastError: { not: null },
      },
      data: { attempts: 0, availableAt: expect.any(Date), lastError: null },
    });
  });
  it("refuses already sent, nonfailed, in-flight, or concurrently retried messages", async () => {
    db.mailMessage.updateMany.mockResolvedValue({ count: 0 });
    const result = await request(server)
      .post("/admin/mail-queue/mail/retry")
      .set("Authorization", `Bearer ${token}`)
      .expect(409);
    expect(result.body.message).toMatch(/failed/i);
  });
});
