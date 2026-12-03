import type { Request, Response } from "express";
import { ProjectStatus, PublicationType } from "@prisma/client";
import { prisma } from "../config/db.js";
import { requirePublicationDocumentAccess } from "../services/publication-access.service.js";
import { HttpError, pageMeta } from "../utils/http.js";
const privateResearcherFields = {
  userId: true,
  email: true,
  researcherNumber: true,
} as const;
const privateProjectFields = {
  submitterId: true,
  submissionKey: true,
  submissionFingerprint: true,
  submissionPayloadHash: true,
  reviewNote: true,
} as const;
const privatePublicationFields = {
  pdfUrl: true,
  reviewNote: true,
  authorAttestedAt: true,
} as const;
function queryText(req: Request, key: string): string {
  const value = req.query[key];
  if (value === undefined) return "";
  if (typeof value !== "string")
    throw new HttpError(422, `${key} must be a single string`);
  return value;
}
function queryInteger(
  req: Request,
  key: string,
  fallback: number,
  max: number,
): number {
  if (req.query[key] === undefined) return fallback;
  const raw = queryText(req, key);
  const value = Number(raw);
  if (
    !/^\d+$/.test(raw) ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > max
  )
    throw new HttpError(422, `${key} must be an integer between 1 and ${max}`);
  return value;
}
function queryEnum(
  req: Request,
  key: string,
  values: readonly string[],
): string {
  const value = queryText(req, key);
  if (value && !values.includes(value))
    throw new HttpError(422, `${key} must be one of: ${values.join(", ")}`);
  return value;
}
const paging = (req: Request) => {
  const limit = queryInteger(req, "limit", 9, 24);
  const page = queryInteger(req, "page", 1, Math.floor(2147483647 / limit) + 1);
  return { page, limit, skip: (page - 1) * limit };
};
export async function home(_req: Request, res: Response) {
  const now = new Date();
  const [
    researchers,
    publications,
    projects,
    areas,
    events,
    news,
    featuredProjects,
    recentPublications,
    people,
  ] = await Promise.all([
    prisma.researcher.count({ where: { active: true } }),
    prisma.publication.count({ where: { workflowStatus: "PUBLISHED" } }),
    prisma.project.count({ where: { reviewStatus: "APPROVED" } }),
    prisma.researchArea.count(),
    prisma.event.findMany({
      where: { published: true, startDate: { gte: now } },
      orderBy: { startDate: "asc" },
      take: 3,
    }),
    prisma.news.findMany({
      where: { published: true },
      orderBy: { publishedAt: "desc" },
      take: 3,
    }),
    prisma.project.findMany({
      omit: privateProjectFields,
      where: { featured: true, reviewStatus: "APPROVED" },
      include: { areas: { include: { area: true } } },
      take: 3,
    }),
    prisma.publication.findMany({
      omit: privatePublicationFields,
      where: { workflowStatus: "PUBLISHED" },
      include: {
        authors: {
          include: { researcher: { omit: privateResearcherFields } },
        },
        areas: { include: { area: true } },
      },
      orderBy: { publicationDate: "desc" },
      take: 4,
    }),
    prisma.researcher.findMany({
      omit: privateResearcherFields,
      where: { active: true },
      include: { areas: { include: { area: true } } },
      take: 4,
    }),
  ]);
  res.json({
    stats: { researchers, publications, projects, areas },
    events,
    news,
    featuredProjects,
    recentPublications,
    researchers: people,
  });
}
export async function areas(_req: Request, res: Response) {
  res.json(
    await prisma.researchArea.findMany({
      include: {
        _count: {
          select: {
            researchers: true,
            projects: { where: { project: { reviewStatus: "APPROVED" } } },
            publications: {
              where: { publication: { workflowStatus: "PUBLISHED" } },
            },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
  );
}
export async function researchers(req: Request, res: Response) {
  const { page, limit, skip } = paging(req),
    q = queryText(req, "q"),
    area = queryText(req, "area");
  const where: any = {
    active: true,
    AND: [
      q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { position: { contains: q, mode: "insensitive" } },
              { biography: { contains: q, mode: "insensitive" } },
            ],
          }
        : {},
      area ? { areas: { some: { area: { slug: area } } } } : {},
    ],
  };
  const [items, total] = await Promise.all([
    prisma.researcher.findMany({
      omit: privateResearcherFields,
      where,
      include: {
        areas: { include: { area: true } },
        _count: {
          select: {
            publications: {
              where: { publication: { workflowStatus: "PUBLISHED" } },
            },
            projects: { where: { project: { reviewStatus: "APPROVED" } } },
          },
        },
      },
      skip,
      take: limit,
      orderBy: { name: "asc" },
    }),
    prisma.researcher.count({ where }),
  ]);
  res.json({ items, meta: pageMeta(page, limit, total) });
}
export async function researcher(req: Request, res: Response) {
  res.json(
    await prisma.researcher.findUniqueOrThrow({
      omit: privateResearcherFields,

      where: { slug: String(req.params.slug), active: true },
      include: {
        areas: { include: { area: true } },
        publications: {
          where: { publication: { workflowStatus: "PUBLISHED" } },
          include: { publication: { omit: privatePublicationFields } },
          orderBy: { authorOrder: "asc" },
        },
        projects: {
          where: { project: { reviewStatus: "APPROVED" } },
          include: { project: { omit: privateProjectFields } },
        },
      },
    }),
  );
}
export async function projects(req: Request, res: Response) {
  const { page, limit, skip } = paging(req),
    q = queryText(req, "q"),
    status = queryEnum(req, "status", Object.values(ProjectStatus));
  const where: any = {
    reviewStatus: "APPROVED",
    AND: [
      q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { abstract: { contains: q, mode: "insensitive" } },
            ],
          }
        : {},
      status ? { status } : {},
    ],
  };
  const [items, total] = await Promise.all([
    prisma.project.findMany({
      omit: privateProjectFields,
      where,
      include: {
        areas: { include: { area: true } },
        researchers: {
          include: { researcher: { omit: privateResearcherFields } },
        },
        _count: {
          select: { publications: { where: { workflowStatus: "PUBLISHED" } } },
        },
      },
      skip,
      take: limit,
      orderBy: { startDate: "desc" },
    }),
    prisma.project.count({ where }),
  ]);
  res.json({ items, meta: pageMeta(page, limit, total) });
}
export async function project(req: Request, res: Response) {
  res.json(
    await prisma.project.findUniqueOrThrow({
      omit: privateProjectFields,
      where: { slug: String(req.params.slug), reviewStatus: "APPROVED" },
      include: {
        areas: { include: { area: true } },
        researchers: {
          include: { researcher: { omit: privateResearcherFields } },
        },
        publications: {
          where: { workflowStatus: "PUBLISHED" },
          omit: privatePublicationFields,
          include: {
            authors: {
              include: { researcher: { omit: privateResearcherFields } },
            },
          },
        },
      },
    }),
  );
}
export async function publications(req: Request, res: Response) {
  const { page, limit, skip } = paging(req),
    q = queryText(req, "q"),
    author = queryText(req, "author"),
    area = queryText(req, "area"),
    type = queryEnum(req, "type", Object.values(PublicationType)),
    year = queryInteger(req, "year", 0, 9999),
    sort =
      queryEnum(req, "sort", ["oldest", "newest"]) === "oldest"
        ? "asc"
        : "desc";
  const where: any = {
    workflowStatus: "PUBLISHED",
    AND: [
      q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { abstract: { contains: q, mode: "insensitive" } },
              { keywords: { has: q.toLowerCase() } },
            ],
          }
        : {},
      author ? { authors: { some: { researcher: { slug: author } } } } : {},
      area ? { areas: { some: { area: { slug: area } } } } : {},
      type ? { type } : {},
      year
        ? {
            publicationDate: {
              gte: new Date(
                `${String(year).padStart(4, "0")}-01-01T00:00:00.000Z`,
              ),
              lt: new Date(
                `${year === 9999 ? "+010000" : String(year + 1).padStart(4, "0")}-01-01T00:00:00.000Z`,
              ),
            },
          }
        : {},
    ],
  };
  const [items, total] = await Promise.all([
    prisma.publication.findMany({
      omit: privatePublicationFields,
      where,
      include: {
        authors: {
          include: { researcher: { omit: privateResearcherFields } },
          orderBy: { authorOrder: "asc" },
        },
        areas: { include: { area: true } },
        project: {
          select: { id: true, slug: true, title: true, reviewStatus: true },
        },
      },
      skip,
      take: limit,
      orderBy: { publicationDate: sort },
    }),
    prisma.publication.count({ where }),
  ]);
  res.json({
    items: items.map(({ project, ...item }) => ({
      ...item,
      project: project?.reviewStatus === "APPROVED" ? project : null,
    })),
    meta: pageMeta(page, limit, total),
  });
}
export async function publication(req: Request, res: Response) {
  const record = await prisma.publication.findUniqueOrThrow({
    omit: privatePublicationFields,
    where: { slug: String(req.params.slug), workflowStatus: "PUBLISHED" },
    include: {
      authors: {
        include: { researcher: { omit: privateResearcherFields } },
        orderBy: { authorOrder: "asc" },
      },
      areas: { include: { area: true } },
      project: {
        select: { id: true, slug: true, title: true, reviewStatus: true },
      },
      document: {
        select: {
          id: true,
          status: true,
          pageCount: true,
          originalName: true,
          sizeBytes: true,
        },
      },
    },
  });
  const { document, project, ...metadata } = record;
  const ready = document?.status === "READY";
  let allowed = false;
  if (ready && req.user && req.user.role !== "VISITOR") {
    try {
      await requirePublicationDocumentAccess(record.id, req.user.id);
      allowed = true;
    } catch (error) {
      if (!(error instanceof HttpError && [403, 404].includes(error.status)))
        throw error;
    }
  }
  res.set("Cache-Control", "private, no-store").json({
    ...metadata,
    project: project?.reviewStatus === "APPROVED" ? project : null,
    document: allowed ? document : null,
    documentRestricted: ready && !allowed,
    documentCapabilities: {
      canRead: allowed,
      canSummarize: allowed,
      canAsk: allowed,
    },
  });
}
export async function content(req: Request, res: Response) {
  const kind = req.params.kind;
  if (kind === "events")
    return res.json(
      await prisma.event.findMany({
        where: { published: true },
        orderBy: { startDate: "desc" },
      }),
    );
  if (kind === "news")
    return res.json(
      await prisma.news.findMany({
        where: { published: true },
        orderBy: { publishedAt: "desc" },
      }),
    );
  if (kind === "resources")
    return res.json(
      await prisma.resource.findMany({
        where: { published: true },
        orderBy: { createdAt: "desc" },
      }),
    );
  res.status(404).json({ message: "Unknown content type" });
}
