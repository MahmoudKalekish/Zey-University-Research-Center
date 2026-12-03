import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../config/db.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { authenticate, authorize } from "../middleware/auth.js";

const kinds = z.enum(["INSTITUTION", "DEPARTMENT", "POSITION", "TOPIC"]);
const input = z.object({
  kind: kinds,
  value: z.string().trim().min(2).max(150),
  parentId: z.string().nullable().optional(),
  active: z.boolean().default(true),
}).strict();
const orderBy = [{ kind: "asc" }, { value: "asc" }] as const;

export const catalogRouter = Router();
catalogRouter.get("/catalog-options", asyncHandler(async (_req, res) => {
  res.json(await prisma.catalogOption.findMany({
    where: { active: true }, orderBy: [...orderBy],
  }));
}));

export const catalogAdminRouter = Router();
catalogAdminRouter.use(authenticate, authorize("ADMIN"));
catalogAdminRouter.get("/catalog-options", asyncHandler(async (_req, res) => {
  res.json(await prisma.catalogOption.findMany({ orderBy: [...orderBy] }));
}));

async function validateParent(
  db: Prisma.TransactionClient, kind: string, parentId?: string | null, requireActive = true,
) {
  if (kind !== "DEPARTMENT" && parentId)
    throw new HttpError(422, "Only departments can have a parent institution.");
  if (kind === "DEPARTMENT" && (!parentId || !(await db.catalogOption.findFirst({
    where: { id: parentId, kind: "INSTITUTION", ...(requireActive ? { active: true } : {}) },
  })))) throw new HttpError(422, "Select an active institution for this department.");
}

async function departmentInstitution(db: Prisma.TransactionClient, parentId?: string | null) {
  const institution = parentId ? await db.catalogOption.findFirst({
    where: { id: parentId, kind: "INSTITUTION" },
  }) : null;
  if (!institution) throw new HttpError(409, "This department needs a valid parent institution.");
  return institution.value;
}

async function inUse(db: Prisma.TransactionClient, kind: string, value: string, parentId?: string | null) {
  if (kind === "INSTITUTION")
    return await db.researcher.count({ where: { affiliation: value } }) +
      await db.researcherApplication.count({ where: { institution: value } });
  if (kind === "DEPARTMENT") return db.researcherApplication.count({
    where: { department: value, institution: await departmentInstitution(db, parentId) },
  });
  if (kind === "POSITION") return db.researcher.count({ where: { position: value } });
  return await db.researcher.count({ where: { interests: { has: value } } }) +
    await db.publication.count({ where: { keywords: { has: value } } }) +
    await db.researcherApplication.count({ where: { keywords: { has: value } } });
}

// Rename references together so changing an approved label preserves its links.
async function renameReferences(db: Prisma.TransactionClient, kind: string, previous: string, next: string, parentId?: string | null) {
  if (kind === "INSTITUTION") {
    await db.researcher.updateMany({ where: { affiliation: previous }, data: { affiliation: next } });
    await db.researcherApplication.updateMany({ where: { institution: previous }, data: { institution: next } });
  } else if (kind === "DEPARTMENT") {
    await db.researcherApplication.updateMany({
      where: { department: previous, institution: await departmentInstitution(db, parentId) },
      data: { department: next },
    });
  } else if (kind === "POSITION") {
    await db.researcher.updateMany({ where: { position: previous }, data: { position: next } });
  } else {
    await db.$executeRaw`UPDATE "Researcher" SET interests=array_replace(interests, ${previous}, ${next}), "updatedAt"=CURRENT_TIMESTAMP WHERE ${previous}=ANY(interests)`;
    await db.$executeRaw`UPDATE "Publication" SET keywords=array_replace(keywords, ${previous}, ${next}), "updatedAt"=CURRENT_TIMESTAMP WHERE ${previous}=ANY(keywords)`;
    await db.$executeRaw`UPDATE "ResearcherApplication" SET keywords=array_replace(keywords, ${previous}, ${next}) WHERE ${previous}=ANY(keywords)`;
  }
}

catalogAdminRouter.post("/catalog-options", asyncHandler(async (req, res) => {
  const data = input.parse(req.body);
  await validateParent(prisma, data.kind, data.parentId, data.active);
  res.status(201).json(await prisma.catalogOption.create({ data }));
}));

catalogAdminRouter.put("/catalog-options/:id", asyncHandler(async (req, res) => {
  const changes = input.omit({ kind: true }).partial().parse(req.body);
  res.json(await prisma.$transaction(async (tx) => {
    const current = await tx.catalogOption.findUniqueOrThrow({ where: { id: String(req.params.id) } });
    await validateParent(tx, current.kind,
      changes.parentId === undefined ? current.parentId : changes.parentId,
      changes.active ?? current.active);
    if (changes.parentId !== undefined && changes.parentId !== current.parentId &&
        await inUse(tx, current.kind, current.value, current.parentId))
      throw new HttpError(409, "This department is in use. Retire it and add a replacement under the other institution.");
    const updated = await tx.catalogOption.update({
      where: { id: current.id, updatedAt: current.updatedAt }, data: changes,
    });
    if (changes.value && changes.value !== current.value)
      await renameReferences(tx, current.kind, current.value, changes.value, current.parentId);
    return updated;
  }));
}));

catalogAdminRouter.delete("/catalog-options/:id", asyncHandler(async (req, res) => {
  await prisma.$transaction(async (tx) => {
    const current = await tx.catalogOption.findUniqueOrThrow({ where: { id: String(req.params.id) } });
    if (await inUse(tx, current.kind, current.value, current.parentId))
      throw new HttpError(409, "This choice is in use. Retire it instead of deleting it.");
    await tx.catalogOption.delete({ where: { id: current.id, updatedAt: current.updatedAt } });
  });
  res.status(204).end();
}));
