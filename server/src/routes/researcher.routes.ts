import { normalizeDoi } from "../domain/identifiers.js";
import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { prisma } from "../config/db.js";
import { researcherSelfSchema } from "../validation/schemas.js";
import { assertCatalogSelections } from "../services/catalog.service.js";
import { z } from "zod";
import { assertResearcherCanEdit } from "../domain/publication-workflow.js";
import { slugify } from "../utils/http.js";

import { requirePublicationManager } from "../services/publication-access.service.js";
export const researcherRouter = Router();
researcherRouter.use(authenticate, authorize("RESEARCHER", "ADMIN"));

researcherRouter.get(
  "/me",
  asyncHandler(async (req: any, res: any) => {
    const profile = await prisma.researcher.findUnique({
      where: { userId: req.user.id },
      include: {
        areas: { include: { area: true } },
        projects: { include: { project: true } },
        publications: { include: { publication: true } },
      },
    });
    res.json(profile);
  }),
);

researcherRouter.put(
  "/me",
  asyncHandler(async (req: any, res: any) => {
    const current = await prisma.researcher.findUnique({
      where: { userId: req.user.id },
    });
    if (!current) throw new HttpError(404, "Researcher profile not found");
    const { areaIds, ...data } = researcherSelfSchema.parse(req.body);
    await assertCatalogSelections({ ...data, areaIds });
    const updated = await prisma.$transaction(async (tx) => {
      if (areaIds) {
        await tx.researcherArea.deleteMany({
          where: { researcherId: current.id },
        });
      }
      return tx.researcher.update({
        where: { id: current.id },
        data: {
          ...data,
          ...(areaIds && {
            areas: { create: areaIds.map((areaId) => ({ areaId })) },
          }),
        },
      });
    });
    res.json(updated);
  }),
);

researcherRouter.get(
  "/publications/:id",
  asyncHandler(async (request, response) => {
    await requirePublicationManager(
      String(request.params.id),
      request.user!.id,
    );
    response.json(
      await prisma.publication.findUniqueOrThrow({
        where: { id: String(request.params.id) },
        include: {
          authors: { include: { researcher: true } },
          areas: { include: { area: true } },
        },
      }),
    );
  }),
);

researcherRouter.put(
  "/publications/:id",
  asyncHandler(async (req: any, res: any) => {
    const profile = await prisma.researcher.findUnique({
      where: { userId: req.user.id },
    });
    if (!profile) throw new HttpError(404, "Researcher profile not found");
    const ownership = await prisma.publicationAuthor.findUnique({
      where: {
        publicationId_researcherId: {
          publicationId: req.params.id,
          researcherId: profile.id,
        },
      },
    });
    if (!ownership)
      throw new HttpError(403, "You may only edit your own publications");
    const publication = await prisma.publication.findUniqueOrThrow({
      where: { id: req.params.id },
      select: { workflowStatus: true },
    });
    assertResearcherCanEdit(publication.workflowStatus);
    const { areaIds, ...data } = z
      .object({
        title: z.string().trim().min(3).optional(),
        abstract: z.string().trim().max(20000).refine(value => value.length === 0 || value.length >= 20).optional(),
        venue: z.string().min(2).optional(),
        keywords: z.array(z.string()).optional(),
        areaIds: z.array(z.string()).min(1).max(8).optional(),
        publicationDate: z.coerce.date().optional(),
        publicationDatePrecision: z.enum(["DAY","MONTH","YEAR"]).optional(),
        contributorNames: z.array(z.string().trim().min(2).max(150)).max(100).optional(),
        type: z.enum(["JOURNAL_ARTICLE","CONFERENCE_PAPER","BOOK_CHAPTER","THESIS","REPORT","DATASET"]).optional(),
        doi: z.string().trim().transform(v => v ? normalizeDoi(v) : null).nullable().optional(),
        externalUrl: z.string().url().nullable().optional(),
      })
      .parse(req.body);
    await assertCatalogSelections({ ...data, areaIds });
    res.json(
      await prisma.$transaction(async (tx) => {
        if (areaIds)
          await tx.publicationArea.deleteMany({
            where: { publicationId: req.params.id },
          });
        return tx.publication.update({
          where: { id: req.params.id, workflowStatus: "DRAFT" },
          data: {
            ...data,
            ...(data.title && { slug: `${slugify(data.title)}-${req.params.id}` }),
            ...(areaIds && {
              areas: {
                create: [...new Set(areaIds)].map((areaId) => ({ areaId })),
              },
            }),
          },
          include: { areas: { include: { area: true } } },
        });
      }),
    );
  }),
);
