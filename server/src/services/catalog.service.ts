import { prisma } from "../config/db.js";
import { HttpError } from "../utils/http.js";
export type CatalogSelections = {
  institution?: string; affiliation?: string; department?: string; position?: string;
  interests?: string[]; keywords?: string[]; areaIds?: string[];
};
export async function assertCatalogSelections(data: CatalogSelections) {
  const options = await prisma.catalogOption.findMany({ where: { active: true } });
  const find = (kind: string, value: string) => options.find(o => o.active && o.kind === kind && o.value === value);
  const institution = data.institution ?? data.affiliation;
  for (const [kind, value] of [["INSTITUTION", institution], ["POSITION", data.position]] as const) {
    if (value !== undefined && !find(kind, value)) throw new HttpError(422, `Choose an active ${kind.toLowerCase()} from the list.`);
  }
  if (data.department !== undefined) {
    const parent = institution ? find("INSTITUTION", institution) : undefined;
    const department = options.find(option => option.active && option.kind === "DEPARTMENT" &&
      option.value === data.department && option.parentId === parent?.id);
    if (!department || !parent)
      throw new HttpError(422, "Choose a department belonging to the selected institution.");
  }
  for (const value of [...(data.interests ?? []), ...(data.keywords ?? [])])
    if (!find("TOPIC", value)) throw new HttpError(422, "Choose approved research topics from the list; free-text keywords are not accepted.");
  if (data.areaIds) {
    const unique = [...new Set(data.areaIds)];
    if (unique.length !== data.areaIds.length || await prisma.researchArea.count({where:{id:{in:unique}}}) !== unique.length)
      throw new HttpError(422,"Choose existing, distinct research areas.");
  }
}
