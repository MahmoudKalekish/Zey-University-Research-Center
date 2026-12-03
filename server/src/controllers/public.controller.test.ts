import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
const db = vi.hoisted(() => {
  const model = () => ({
    findMany: vi.fn(async () => []),
    count: vi.fn(async () => 0),
    findUniqueOrThrow: vi.fn(async () => ({
      id: "publication",
      document: null,
    })),
  });
  return {
    publication: model(),
    researcher: model(),
    project: model(),
    researchArea: model(),
    event: model(),
    news: model(),
    aiConversation: { upsert: vi.fn(async () => ({ id: "session" })) },
    aiMessage: { createMany: vi.fn() },
  };
});
vi.mock("../config/db.js", () => ({ prisma: db }));
import * as controller from "./public.controller.js";
import { globalSearch } from "../services/search.service.js";
import { askResearchAssistant } from "../services/ai.service.js";

const req = { query: {}, params: { slug: "paper" } } as unknown as Request;
const response = () =>
  ({ json: vi.fn(), set: vi.fn().mockReturnThis() }) as unknown as Response;
beforeEach(() => vi.clearAllMocks());
describe("public publication visibility", () => {
  it("filters home publication statistics and recent work", async () => {
    await controller.home(req, response());
    expect(db.publication.count).toHaveBeenCalledWith({
      where: { workflowStatus: "PUBLISHED" },
    });
    expect(db.publication.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { workflowStatus: "PUBLISHED" } }),
    );
  });
  it("filters both catalogue items and totals", async () => {
    await controller.publications(req, response());
    expect(db.publication.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ workflowStatus: "PUBLISHED" }),
      }),
    );
    expect(db.publication.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ workflowStatus: "PUBLISHED" }),
    });
  });
  it("filters direct detail and exposes safe metadata-only document capabilities", async () => {
    const res = response();
    await controller.publication(req, res);
    expect(db.publication.findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: "paper", workflowStatus: "PUBLISHED" },
      }),
    );
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        documentCapabilities: {
          canRead: false,
          canSummarize: false,
          canAsk: false,
        },
      }),
    );
    expect(
      JSON.stringify(db.publication.findUniqueOrThrow.mock.calls),
    ).not.toMatch(/storageKey|sha256/);
  });
  it("filters researcher and project publication relationships", async () => {
    await controller.researcher(req, response());
    await controller.project(req, response());
    expect(db.researcher.findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          publications: expect.objectContaining({
            where: { publication: { workflowStatus: "PUBLISHED" } },
          }),
        }),
      }),
    );
    expect(db.project.findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          publications: expect.objectContaining({
            where: { workflowStatus: "PUBLISHED" },
          }),
        }),
      }),
    );
  });
  it("filters global search and center assistant statistics and fallback catalogues", async () => {
    await globalSearch("leaks");
    expect(db.publication.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ workflowStatus: "PUBLISHED" }),
      }),
    );
    await askResearchAssistant("How many publications?", "session");
    expect(db.publication.count).toHaveBeenCalledWith({
      where: { workflowStatus: "PUBLISHED" },
    });
    vi.clearAllMocks();
    await askResearchAssistant("List publications", "session");
    for (const [query] of db.publication.findMany.mock
      .calls as unknown as Array<[{ where?: unknown }]>)
      expect(query.where).toMatchObject({ workflowStatus: "PUBLISHED" });
  });
  it("filters relationship counts in area, researcher and project catalogues", async () => {
    await controller.areas(req, response());
    await controller.researchers(req, response());
    await controller.projects(req, response());
    expect(db.researchArea.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          _count: {
            select: expect.objectContaining({
              publications: {
                where: { publication: { workflowStatus: "PUBLISHED" } },
              },
            }),
          },
        },
      }),
    );
    expect(db.researcher.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          _count: {
            select: expect.objectContaining({
              publications: {
                where: { publication: { workflowStatus: "PUBLISHED" } },
              },
            }),
          },
        }),
      }),
    );
    expect(db.project.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          _count: {
            select: {
              publications: { where: { workflowStatus: "PUBLISHED" } },
            },
          },
        }),
      }),
    );
  });
});

describe("public catalogue query validation", () => {
  it.each(["0", "-1", "1.5", "Infinity", "NaN", "", ["1", "2"], {}])(
    "rejects invalid page %j before querying",
    async (page) => {
      await expect(
        controller.projects(
          { ...req, query: { page } } as unknown as Request,
          response(),
        ),
      ).rejects.toMatchObject({
        status: 422,
        message: expect.stringContaining("page"),
      });
      expect(db.project.findMany).not.toHaveBeenCalled();
    },
  );
  it.each(["0", "25", "1.5", "Infinity"])(
    "rejects invalid limit %s",
    async (limit) => {
      await expect(
        controller.researchers(
          { ...req, query: { limit } } as unknown as Request,
          response(),
        ),
      ).rejects.toMatchObject({
        status: 422,
        message: expect.stringContaining("limit"),
      });
    },
  );
  it.each([
    { type: "ARTICLE" },
    { year: "2026.5" },
    { year: "Infinity" },
    { year: "0" },
    { year: "10000" },
    { sort: "random" },
  ])("rejects invalid publication filter %j", async (query) => {
    await expect(
      controller.publications(
        { ...req, query } as unknown as Request,
        response(),
      ),
    ).rejects.toMatchObject({ status: 422 });
    expect(db.publication.findMany).not.toHaveBeenCalled();
  });
  it("rejects unknown project status", async () => {
    await expect(
      controller.projects(
        { ...req, query: { status: "unknown" } } as unknown as Request,
        response(),
      ),
    ).rejects.toMatchObject({
      status: 422,
      message: expect.stringContaining("status"),
    });
  });
  it("accepts every supported publication type and an early year", async () => {
    for (const type of [
      "JOURNAL_ARTICLE",
      "CONFERENCE_PAPER",
      "BOOK_CHAPTER",
      "THESIS",
      "REPORT",
      "DATASET",
    ] as const) {
      await controller.publications(
        {
          ...req,
          query: { type, year: "1999", page: "2", limit: "24" },
        } as unknown as Request,
        response(),
      );
      expect(db.publication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 24,
          take: 24,
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              { type },
              {
                publicationDate: {
                  gte: new Date("1999-01-01"),
                  lt: new Date("2000-01-01"),
                },
              },
            ]),
          }),
        }),
      );
    }
  });
});

describe("public project moderation", () => {
  it("excludes unapproved projects from home counts, featured work, list and direct detail", async () => {
    await controller.home(req, response());
    await controller.projects(req, response());
    await controller.project(req, response());
    for (const [query] of db.project.count.mock.calls as unknown as Array<
      [{ where: unknown }]
    >)
      expect(query.where).toMatchObject({ reviewStatus: "APPROVED" });
    for (const [query] of db.project.findMany.mock.calls as unknown as Array<
      [{ where: unknown }]
    >)
      expect(query.where).toMatchObject({ reviewStatus: "APPROVED" });
    expect(db.project.findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: "paper", reviewStatus: "APPROVED" },
      }),
    );
  });
  it("excludes pending projects from area and researcher relationships and counts", async () => {
    await controller.areas(req, response());
    await controller.researchers(req, response());
    await controller.researcher(req, response());
    const projectCount = { where: { project: { reviewStatus: "APPROVED" } } };
    expect(db.researchArea.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          _count: {
            select: expect.objectContaining({ projects: projectCount }),
          },
        },
      }),
    );
    expect(db.researcher.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          _count: {
            select: expect.objectContaining({ projects: projectCount }),
          },
        }),
      }),
    );
    expect(db.researcher.findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          projects: expect.objectContaining(projectCount),
        }),
      }),
    );
  });
});

describe("publication project metadata visibility", () => {
  it("does not expose a pending linked project through publication detail", async () => {
    db.publication.findUniqueOrThrow.mockResolvedValueOnce({
      id: "published-paper",
      document: null,
      project: {
        id: "pending",
        title: "Unreviewed draft",
        slug: "secret",
        reviewStatus: "PENDING",
      },
    } as any);
    const res = response();
    await controller.publication(req, res);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ project: null }),
    );
    expect(JSON.stringify(vi.mocked(res.json).mock.calls)).not.toContain(
      "Unreviewed draft",
    );
  });
  it("interprets early and maximum years as valid UTC calendar bounds", async () => {
    for (const [year, from, to] of [
      ["1", "0001-01-01T00:00:00.000Z", "0002-01-01T00:00:00.000Z"],
      ["9999", "9999-01-01T00:00:00.000Z", "+010000-01-01T00:00:00.000Z"],
    ] as const) {
      await controller.publications(
        { ...req, query: { year } } as unknown as Request,
        response(),
      );
      expect(db.publication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: expect.arrayContaining([
              { publicationDate: { gte: new Date(from), lt: new Date(to) } },
            ]),
          }),
        }),
      );
    }
  });
});

describe("public catalogue private identifier protection", () => {
  it("omits researcher numbers from every direct and nested researcher projection", async () => {
    await controller.home(req, response());
    await controller.researchers(req, response());
    await controller.researcher(req, response());
    await controller.projects(req, response());
    await controller.project(req, response());
    await controller.publications(req, response());
    await controller.publication(req, response());
    for (const model of [db.researcher, db.publication, db.project]) {
      for (const method of [model.findMany, model.findUniqueOrThrow]) {
        for (const [query] of method.mock.calls as unknown as Array<
          [Record<string, any>]
        >) {
          const check = (value: any) => {
            if (!value || typeof value !== "object") return;
            if (value.omit?.userId)
              expect(value.omit).toMatchObject({
                researcherNumber: true,
                email: true,
              });
            for (const child of Object.values(value)) check(child);
          };
          check(query);
        }
      }
    }
  });
  it("omits submission identifiers and private review notes from public projects", async () => {
    await controller.home(req, response());
    await controller.projects(req, response());
    await controller.project(req, response());
    await controller.researcher(req, response());
    const omit = {
      submitterId: true,
      submissionKey: true,
      submissionFingerprint: true,
      submissionPayloadHash: true,
      reviewNote: true,
    };
    for (const method of [db.project.findMany, db.project.findUniqueOrThrow]) {
      for (const [query] of method.mock.calls as unknown as Array<
        [{ omit?: unknown }]
      >)
        expect(query.omit).toMatchObject(omit);
    }
    expect(db.researcher.findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          projects: expect.objectContaining({ include: { project: { omit } } }),
        }),
      }),
    );
  });
});

describe("public pagination database bounds", () => {
  it.each([
    controller.projects,
    controller.publications,
    controller.researchers,
  ])("rejects pages whose skip exceeds PostgreSQL int32", async (list) => {
    await expect(
      list(
        { ...req, query: { page: "1000000000" } } as unknown as Request,
        response(),
      ),
    ).rejects.toMatchObject({
      status: 422,
      message: expect.stringContaining("page"),
    });
    expect(db.project.findMany).not.toHaveBeenCalled();
    expect(db.publication.findMany).not.toHaveBeenCalled();
    expect(db.researcher.findMany).not.toHaveBeenCalled();
  });
  it("accepts the last safe offset for a chosen limit and rejects the next page", async () => {
    const maxPage = Math.floor(2147483647 / 24) + 1;
    await controller.projects(
      {
        ...req,
        query: { page: String(maxPage), limit: "24" },
      } as unknown as Request,
      response(),
    );
    expect(db.project.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: (maxPage - 1) * 24 }),
    );
    await expect(
      controller.projects(
        {
          ...req,
          query: { page: String(maxPage + 1), limit: "24" },
        } as unknown as Request,
        response(),
      ),
    ).rejects.toMatchObject({ status: 422 });
  });
});
