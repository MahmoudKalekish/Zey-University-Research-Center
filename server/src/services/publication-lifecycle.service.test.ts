import { describe, expect, it, vi } from "vitest";
import { createPublicationLifecycleService } from "./publication-lifecycle.service.js";

function setup(status = "DRAFT", documentStatus: string | null = "READY") {
  const repository = {
    find: vi.fn(async () => ({
      id: "paper",
      title: "Campus Water Sensor Evaluation",
      abstract:
        "This study evaluates a campus monitoring system, tests its sensors, and describes its findings and limitations.",
      keywords: ["water", "sensors", "campus"],
      authorAttestedAt: new Date(),
      _count: { authors: 1, areas: 1 },
      workflowStatus: status,
      document: documentStatus ? { status: documentStatus } : null,
    })),
    transition: vi.fn(
      async (_id: string, _from: string, data: unknown) => data,
    ),
  };
  return {
    repository,
    service: createPublicationLifecycleService(repository as any),
  };
}
describe("publication lifecycle orchestration", () => {
  it("requires a processed document before submission and does not mutate on failure", async () => {
    const { service, repository } = setup("DRAFT", "FAILED");
    await expect(
      service.transition("paper", "READY_FOR_REVIEW", "author", "RESEARCHER"),
    ).rejects.toMatchObject({ status: 409 });
    expect(repository.transition).not.toHaveBeenCalled();
  });
  it("passes the expected old state to an atomic transition", async () => {
    const { service, repository } = setup("READY_FOR_REVIEW");
    await service.transition(
      "paper",
      "PUBLISHED",
      "admin",
      "ADMIN",
      undefined,
      true,
    );
    expect(repository.transition).toHaveBeenCalledWith(
      "paper",
      "READY_FOR_REVIEW",
      expect.objectContaining({
        workflowStatus: "PUBLISHED",
        publishedAt: expect.any(Date),
      }),
    );
  });
  it("rejects missing consent and incomplete metadata before moving a draft to review", async () => {
    const { service, repository } = setup();
    await expect(
      service.transition("paper", "READY_FOR_REVIEW", "author", "RESEARCHER"),
    ).rejects.toMatchObject({ status: 422 });
    repository.find.mockResolvedValueOnce({
      ...(await repository.find()),
      _count: { authors: 1, areas: 0 },
    });
    await expect(
      service.transition(
        "paper",
        "READY_FOR_REVIEW",
        "author",
        "RESEARCHER",
        undefined,
        true,
      ),
    ).rejects.toMatchObject({ status: 422 });
    expect(repository.transition).not.toHaveBeenCalled();
  });
  it("accepts a description and research area without free-text keywords", async () => {
    const { service, repository } = setup();
    repository.find.mockResolvedValueOnce({
      ...(await repository.find()),
      title: "My CV",
      abstract: "A brief work and skills overview.",
      keywords: [],
    });
    await expect(
      service.transition(
        "paper",
        "READY_FOR_REVIEW",
        "author",
        "RESEARCHER",
        undefined,
        true,
      ),
    ).resolves.toMatchObject({ workflowStatus: "READY_FOR_REVIEW" });
  });
  it("prevents researchers publishing and rejects unknown records", async () => {
    const { service, repository } = setup("READY_FOR_REVIEW");
    await expect(
      service.transition("paper", "PUBLISHED", "author", "RESEARCHER"),
    ).rejects.toMatchObject({ status: 409 });
    repository.find.mockResolvedValueOnce(null as any);
    await expect(
      service.transition("missing", "PUBLISHED", "admin", "ADMIN"),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe("DOI catalogue publication", () => {
  it("lets an admin publish a DOI-only draft directly without an uploaded PDF or author attestation", async () => {
    const {service,repository}=setup("DRAFT",null);
    repository.find.mockResolvedValueOnce({...await repository.find(),doi:"10.1038/nphys1170",abstract:"",authorAttestedAt:null} as any);
    await expect(service.transition("paper","PUBLISHED","admin","ADMIN",undefined,true)).resolves.toMatchObject({workflowStatus:"PUBLISHED"});
  });
  it("lets a researcher submit a DOI-only record for review, but never publish it", async () => {
    const {service,repository}=setup("DRAFT",null);
    repository.find.mockResolvedValueOnce({...await repository.find(),doi:"10.1038/nphys1170",abstract:""} as any);
    await expect(service.transition("paper","READY_FOR_REVIEW","author","RESEARCHER",undefined,true)).resolves.toMatchObject({workflowStatus:"READY_FOR_REVIEW"});
    await expect(service.transition("paper","PUBLISHED","author","RESEARCHER",undefined,true)).rejects.toMatchObject({status:409});
  });
  it("does not let a DOI bypass processing for an attached failed PDF", async () => {
    const {service,repository}=setup("DRAFT","FAILED");
    repository.find.mockResolvedValueOnce({...await repository.find(),doi:"10.1038/nphys1170"} as any);
    await expect(service.transition("paper","PUBLISHED","admin","ADMIN",undefined,true)).rejects.toMatchObject({status:409});
  });
});
