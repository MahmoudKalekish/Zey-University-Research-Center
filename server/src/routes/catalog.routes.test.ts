import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({
  catalogOption: { findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
  researcher: { count: vi.fn(), updateMany: vi.fn() },
  researcherApplication: { count: vi.fn(), updateMany: vi.fn() },
  publication: { count: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("../config/db.js", () => ({ prisma: db }));
vi.mock("../middleware/auth.js", () => ({
  authenticate: (_req: unknown, _res: unknown, next: () => void) => next(),
  authorize: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));
import { catalogAdminRouter } from "./catalog.routes.js";
import { errorHandler } from "../middleware/errors.js";
const app = express();
app.use(express.json());
app.use("/admin", catalogAdminRouter);
app.use(errorHandler);
const option = { id: "position", kind: "POSITION", value: "Researcher", parentId: null, active: true, updatedAt: new Date() };
beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(callback => callback(db));
  db.catalogOption.findUniqueOrThrow.mockResolvedValue(option);
  db.catalogOption.update.mockResolvedValue(option);
  db.researcher.count.mockResolvedValue(0);
  db.researcherApplication.count.mockResolvedValue(0);
  db.publication.count.mockResolvedValue(0);
});
describe("managed vocabulary changes", () => {
  it("renames a used position and its profile references together", async () => {
    await request(app).put("/admin/catalog-options/position").send({ value: "Research Fellow" }).expect(200);
    expect(db.researcher.updateMany).toHaveBeenCalledWith({ where: { position: "Researcher" }, data: { position: "Research Fellow" } });
    expect(db.$transaction).toHaveBeenCalledOnce();
  });
  it("can retire a department after its institution is retired", async () => {
    db.catalogOption.findUniqueOrThrow.mockResolvedValue({ ...option, kind: "DEPARTMENT", parentId: "institution" });
    db.catalogOption.findFirst.mockResolvedValue({ id: "institution", kind: "INSTITUTION", active: false });
    await request(app).put("/admin/catalog-options/department").send({ active: false }).expect(200);
    expect(db.catalogOption.findFirst).toHaveBeenCalledWith({ where: { id: "institution", kind: "INSTITUTION" } });
  });
  it("keeps used choices instead of deleting their history", async () => {
    db.researcher.count.mockResolvedValue(1);
    await request(app).delete("/admin/catalog-options/position").expect(409);
    expect(db.catalogOption.delete).not.toHaveBeenCalled();
  });
  it("renames department references only inside the selected institution", async () => {
    db.catalogOption.findUniqueOrThrow.mockResolvedValue({ ...option, kind: "DEPARTMENT", value: "Computer Science", parentId: "lu" });
    db.catalogOption.findFirst.mockResolvedValue({ id: "lu", kind: "INSTITUTION", value: "Lebanese University", active: true });
    await request(app).put("/admin/catalog-options/department").send({ value: "Computing" }).expect(200);
    expect(db.researcherApplication.updateMany).toHaveBeenCalledWith({
      where: { department: "Computer Science", institution: "Lebanese University" },
      data: { department: "Computing" },
    });
  });
});
