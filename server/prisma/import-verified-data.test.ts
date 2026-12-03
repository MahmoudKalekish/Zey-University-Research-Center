import { describe, expect, it } from "vitest";
import { importVerifiedData, type ImportStore } from "./import-verified-data.js";

describe("verified research import", () => {
  it("keeps existing edits and unrelated data intact across repeated imports without account access", async () => {
    const researchers = new Map<string, Record<string, unknown>>([
      ["verified-lu-ali-kalakech", { id: "verified-lu-ali-kalakech", name: "Ali Kalakech", biography: "Administrator correction", userId: "existing-account" }],
      ["unrelated", { id: "unrelated", name: "Keep me" }],
    ]);
    const publications = new Map<string, Record<string, unknown>>();
    const upsert = (rows: Map<string, Record<string, unknown>>) => async (args: { where: { id: string }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
      const row = rows.get(args.where.id);
      if (row) Object.assign(row, args.update);
      else rows.set(args.where.id, { ...args.create });
      return { id: args.where.id };
    };
    // The database is external; expose only the supported non-destructive delegates.
    const store = new Proxy({ researcher: { upsert: upsert(researchers) }, publication: { upsert: upsert(publications) } }, {
      get(target, property) {
        if (!(property in target)) throw new Error(`Forbidden database access: ${String(property)}`);
        return Reflect.get(target, property);
      },
    }) as ImportStore;
    await importVerifiedData(store);
    const count = { researchers: researchers.size, publications: publications.size };
    publications.get("verified-doi-10.5815-ijitcs.2014.03.03")!.abstract = "Reviewed description";
    await importVerifiedData(store);
    expect({ researchers: researchers.size, publications: publications.size }).toEqual(count);
    expect(researchers.get("verified-lu-ali-kalakech")).toEqual({ id: "verified-lu-ali-kalakech", name: "Ali Kalakech", biography: "Administrator correction", userId: "existing-account" });
    expect(researchers.get("unrelated")).toEqual({ id: "unrelated", name: "Keep me" });
    expect(researchers.size).toBe(6);
    expect(publications.size).toBe(1);
    const paper = publications.get("verified-doi-10.5815-ijitcs.2014.03.03");
    expect(paper?.workflowStatus).toBe("DRAFT");
    expect(paper?.abstract).toBe("Reviewed description");
    expect(paper?.doi).toBe("10.5815/ijitcs.2014.03.03");
    expect(paper?.contributorNames).toEqual(["Ibrahim Sayed Ahmad", "Ali Kalakech", "Seifedine Kadry"]);
    expect(paper?.authors).toEqual({ create: [{ researcher: { connect: { id: "verified-lu-ali-kalakech" } }, authorOrder: 1 }] });
    expect(researchers.get("verified-lu-nada-meskaoui")?.email).toBeNull();
    expect([...researchers.values()].some((row) => row.name === "Dr. Jalal Abdelhalim")).toBe(false);
    for (const row of researchers.values()) {
      if (row.id === "unrelated" || row.id === "verified-lu-ali-kalakech") continue;
      expect(row.userId).toBeUndefined();
      expect(row.orcid).toBeUndefined();
    }
  });
});
