import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => {
  const model = () => ({
    findMany: vi.fn(async () => []),
    count: vi.fn(async () => 0),
  });
  return {
    publication: model(),
    researcher: model(),
    project: model(),
    researchArea: model(),
    aiConversation: { upsert: vi.fn(async () => ({ id: "conversation" })) },
    aiMessage: { createMany: vi.fn(async () => ({})) },
  };
});
vi.mock("../config/db.js", () => ({ prisma: db }));
import { globalSearch } from "./search.service.js";
import { askResearchAssistant } from "./ai.service.js";
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 503 })),
  );
});
afterEach(() => vi.unstubAllGlobals());
const researcherOmit = { userId: true, email: true, researcherNumber: true };
const projectOmit = {
  submitterId: true,
  submissionKey: true,
  submissionFingerprint: true,
  submissionPayloadHash: true,
  reviewNote: true,
};
describe("public search project moderation and private fields", () => {
  it.each(["climate", "active projects", "active climate projects"])(
    "constrains projects and nested project matching for %s",
    async (question) => {
      await globalSearch(question);
      expect(db.project.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ reviewStatus: "APPROVED" }),
          omit: projectOmit,
          include: expect.objectContaining({
            researchers: { include: { researcher: { omit: researcherOmit } } },
          }),
        }),
      );
      expect(db.publication.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({
                project: expect.objectContaining({ reviewStatus: "APPROVED" }),
              }),
            ]),
          }),
          include: expect.objectContaining({
            project: {
              select: { id: true, slug: true, title: true, reviewStatus: true },
            },
            authors: expect.objectContaining({
              include: { researcher: { omit: researcherOmit } },
            }),
          }),
        }),
      );
      expect(db.researcher.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ omit: researcherOmit }),
      );
    },
  );
  it.each(["PENDING", "REJECTED"])(
    "removes a %s linked project from published search results",
    async (reviewStatus) => {
      db.publication.findMany.mockResolvedValueOnce([
        {
          id: "paper",
          project: {
            id: "private-project",
            title: "Unreviewed secret",
            slug: "secret",
            reviewStatus,
          },
        },
      ] as never);
      const result = await globalSearch("paper");
      expect(result.publications[0]).toMatchObject({ project: null });
      expect(JSON.stringify(result)).not.toContain("Unreviewed secret");
    },
  );
});
describe("center assistant visibility", () => {
  it("counts only approved projects", async () => {
    await askResearchAssistant("How many projects?", "session");
    expect(db.project.count).toHaveBeenCalledWith({
      where: { reviewStatus: "APPROVED" },
    });
  });
  it("constrains all project fallback catalogues and removes internal identifiers", async () => {
    await askResearchAssistant("List projects", "session");
    const queries = db.project.findMany.mock.calls as unknown as Array<
      [{ where: unknown; omit: unknown }]
    >;
    expect(queries.length).toBeGreaterThan(1);
    for (const [query] of queries) {
      expect(query.where).toMatchObject({ reviewStatus: "APPROVED" });
      expect(query.omit).toEqual(projectOmit);
    }
  });
  it("uses safe publication and researcher fallback projections", async () => {
    await askResearchAssistant("List publications and researchers", "session");
    const publicationQueries = db.publication.findMany.mock
      .calls as unknown as Array<[Record<string, any>]>;
    expect(publicationQueries.length).toBeGreaterThan(1);
    for (const [query] of publicationQueries) {
      expect(query.omit).toMatchObject({
        pdfUrl: true,
        reviewNote: true,
        authorAttestedAt: true,
      });
      expect(query.include.authors.include.researcher).toEqual({
        omit: researcherOmit,
      });
      expect(query.include.project).toEqual({
        select: { id: true, slug: true, title: true, reviewStatus: true },
      });
    }
    for (const [query] of db.researcher.findMany.mock.calls as unknown as Array<
      [{ omit: unknown }]
    >)
      expect(query.omit).toEqual(researcherOmit);
  });
});

it("keeps pending and rejected project titles out of assistant answers, sources, evidence and saved messages", async () => {
  const records = [
    {
      id: "approved",
      title: "Approved solar project",
      slug: "solar",
      status: "ACTIVE",
      reviewStatus: "APPROVED",
      abstract: "Public evidence",
      researchers: [],
      areas: [],
    },
    {
      id: "pending",
      title: "Secret pending project",
      slug: "pending",
      status: "ACTIVE",
      reviewStatus: "PENDING",
      abstract: "Pending evidence",
      researchers: [],
      areas: [],
    },
    {
      id: "rejected",
      title: "Secret rejected project",
      slug: "rejected",
      status: "ACTIVE",
      reviewStatus: "REJECTED",
      abstract: "Rejected evidence",
      researchers: [],
      areas: [],
    },
  ];
  db.project.findMany.mockImplementationOnce(async (...args: unknown[]) => {
    const query = args[0] as { where?: { reviewStatus?: string } };
    return records.filter(
      (record) =>
        !query.where?.reviewStatus ||
        record.reviewStatus === query.where.reviewStatus,
    ) as never;
  });
  const result = await askResearchAssistant("Find solar projects", "session");
  expect(result.sources).toEqual([
    {
      type: "project",
      id: "approved",
      title: "Approved solar project",
      slug: "solar",
    },
  ]);
  expect(result.answer).toContain("Approved solar project");
  const evidenceAndSaved = JSON.stringify([
    result,
    vi.mocked(fetch).mock.calls,
    db.aiMessage.createMany.mock.calls,
  ]);
  expect(evidenceAndSaved).not.toMatch(
    /Secret pending|Secret rejected|Pending evidence|Rejected evidence/,
  );
  expect(JSON.stringify(vi.mocked(fetch).mock.calls)).toContain(
    "Public evidence",
  );
});
