import express, { type Request } from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({
  researcherApplication: { findUnique: vi.fn(), create: vi.fn() },
  researchArea: { findUnique: vi.fn() },
}));
vi.mock("../config/db.js", () => ({ prisma: db }));
vi.mock("../services/catalog.service.js", () => ({ assertCatalogSelections: vi.fn() }));
vi.mock("../middleware/auth.js", () => ({
  authenticate: (req: Request, _res: unknown, next: () => void) => {
    req.user = { id: "applicant", email: "applicant@university.edu", role: "VISITOR" };
    next();
  },
  authorize: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));
import { researcherApplicationRouter } from "./researcher-application.routes.js";
import { errorHandler } from "../middleware/errors.js";
const app = express();
app.use(express.json());
app.use("/applications", researcherApplicationRouter);
app.use(errorHandler);
const input = {
  category: "STUDENT", institution: "Zey University Research Center", department: "Computer Science",
  institutionalEmail: "applicant@university.edu", areaId: "area", consent: true,
};
beforeEach(() => {
  vi.clearAllMocks();
  db.researcherApplication.findUnique.mockResolvedValue(null);
  db.researcherApplication.create.mockResolvedValue({ status: "PENDING", createdAt: new Date() });
  db.researchArea.findUnique.mockResolvedValue({ id: "area" });
});
describe("simplified researcher applications", () => {
  it("accepts structured affiliation without proposal, current-work or benefit answers", async () => {
    const result = await request(app).post("/applications").send(input).expect(201);
    expect(result.body.status).toBe("PENDING");
    expect(db.researcherApplication.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ userId: "applicant", department: "Computer Science", proposal: "", experience: "", benefit: "" }),
    }));
  });
  it("does not accept the removed free-text answers through direct API requests", async () => {
    await request(app).post("/applications").send({ ...input, proposal: "Arbitrary text" }).expect(422);
    expect(db.researcherApplication.create).not.toHaveBeenCalled();
  });
  it("still requires consent and an affiliation selection", async () => {
    await request(app).post("/applications").send({ ...input, consent: false }).expect(422);
    await request(app).post("/applications").send({ ...input, department: "" }).expect(422);
    expect(db.researcherApplication.create).not.toHaveBeenCalled();
  });
});
