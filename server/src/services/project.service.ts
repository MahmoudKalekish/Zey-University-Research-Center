import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../config/db.js";
import { HttpError, slugify } from "../utils/http.js";
import { projectSchema } from "../validation/schemas.js";
import { assertCatalogSelections } from "./catalog.service.js";
export function assertDateRange(start: Date, end?: Date|null) {
  if (!Number.isFinite(start.getTime()) || (end && (!Number.isFinite(end.getTime()) || end < start))) throw new HttpError(422,"End date must be on or after the start date.");
}
export async function createResearcherProject(userId: string, requestKey: string, input: z.infer<typeof projectSchema>) {
  if (!/^[a-zA-Z0-9-]{16,100}$/.test(requestKey)) throw new HttpError(422,"A valid submission request key is required.");
  assertDateRange(input.startDate,input.endDate);
  if (!input.areaIds.length) throw new HttpError(422,"Choose at least one research area.");
  await assertCatalogSelections({areaIds:input.areaIds});
  const profile = await prisma.researcher.findUnique({where:{userId}});
  if (!profile?.active) throw new HttpError(403,"An active researcher profile is required.");
  const normalize = (v:string)=>v.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase();
  const submissionFingerprint = createHash("sha256").update([normalize(input.title),normalize(input.abstract),input.startDate.toISOString()].join("\n")).digest("hex");
  const submissionPayloadHash = createHash("sha256").update(JSON.stringify({
    title: normalize(input.title), description: normalize(input.description), abstract: normalize(input.abstract),
    objectives: input.objectives.map(normalize), startDate: input.startDate.toISOString(), endDate: input.endDate?.toISOString() ?? null,
    status: input.status, funding: input.funding?.trim() || null, areaIds: [...input.areaIds].sort(),
  })).digest("hex");
  const submissionKey = `${userId}:${requestKey}`;
  const existing = await prisma.project.findUnique({where:{submissionKey}});
  if(existing) {
    if(existing.submissionPayloadHash!==submissionPayloadHash) throw new HttpError(409,"This request was already used for a different project. Start a new submission.");
    return existing;
  }
  try {
    const { areaIds, researcherIds: _researchers, ...data } = input;
    void _researchers;
    return await prisma.project.create({data:{...data,slug:`${slugify(input.title)}-${requestKey}`,featured:false,reviewStatus:"PENDING",submitterId:userId,submissionKey,submissionFingerprint,submissionPayloadHash,areas:{create:areaIds.map(areaId=>({areaId}))},researchers:{create:[{researcherId:profile.id}]}}});
  } catch(error) {
    if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==="P2002") {
      const retried=await prisma.project.findUnique({where:{submissionKey}});
      if(retried?.submissionPayloadHash===submissionPayloadHash) return retried;
      throw new HttpError(409,"This project has already been submitted. Check My projects before creating another.");
    }
    throw error;
  }
}
