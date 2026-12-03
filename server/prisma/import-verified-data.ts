import "dotenv/config";
import { PrismaClient, type Prisma } from "@prisma/client";
import { pathToFileURL } from "node:url";
import { pendingResearchers, verifiedPublications, verifiedResearchers } from "./fixtures/verified-researchers.js";

/** Only create-only upserts are exposed: no account, email, delete or reset capability. */
export interface ImportStore {
  researcher: { upsert(args: { where: { id: string }; create: Prisma.ResearcherUncheckedCreateInput; update: Record<string, never> }): Promise<{ id: string }> };
  publication: { upsert(args: { where: { id: string }; create: Prisma.PublicationCreateInput; update: Record<string, never> }): Promise<{ id: string }> };
}

export async function importVerifiedData(store: ImportStore) {
  for (const { sources: _sources, ...researcher } of verifiedResearchers) {
    void _sources; // Provenance stays in the versioned fixture and documentation.
    await store.researcher.upsert({ where: { id: researcher.id }, create: researcher, update: {} });
  }
  for (const { sources: _sources, authors, authorNames, ...publication } of verifiedPublications) {
    void _sources;
    await store.publication.upsert({
      where: { id: publication.id },
      create: {
        ...publication,
        publicationDate: new Date(publication.publicationDate),
        keywords: [],
        contributorNames: authorNames,
        workflowStatus: "DRAFT",
        reviewNote: `Source-backed import; review before publication. Full author list: ${authorNames.join("; ")}. Only verified directory profiles are linked.`,
        authors: { create: authors.map(({ researcherId, order }) => ({ researcher: { connect: { id: researcherId } }, authorOrder: order })) },
      },
      update: {},
    });
  }
  return { researchers: verifiedResearchers.length, publications: verifiedPublications.length, pending: pendingResearchers };
}

// Importing this module for tests never connects to the database.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const prisma = new PrismaClient();
  try {
    const result = await prisma.$transaction((tx) => importVerifiedData(tx));
    console.log("Verified research import completed (existing records preserved):", result);
  } catch (error) {
    console.error("Verified research import failed; transaction rolled back:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
