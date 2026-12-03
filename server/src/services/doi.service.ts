import { normalizeDoi } from "../domain/identifiers.js";
import { HttpError } from "../utils/http.js";

export interface DoiMetadata {
  doi: string;
  externalUrl: string;
  title?: string;
  abstract?: string;
  venue?: string;
  /** Preserve precision supplied by Crossref: YYYY, YYYY-MM or YYYY-MM-DD. */
  publicationDate?: string;
}

function plainText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const result = value
    .replace(/<[^>]*>/g, " ")
    .replace(
      /&(?:amp|lt|gt|quot|apos);/g,
      (entity) =>
        ({
          "&amp;": "&",
          "&lt;": "<",
          "&gt;": ">",
          "&quot;": '"',
          "&apos;": "'",
        })[entity]!,
    )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
  return result || undefined;
}
function firstText(value: unknown): string | undefined {
  return plainText(Array.isArray(value) ? value[0] : undefined, 1000);
}
function publicationDate(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const parts = (value as Record<string, unknown>)["date-parts"];
  if (!Array.isArray(parts) || !Array.isArray(parts[0])) return undefined;
  const [year, month, day] = parts[0] as unknown[];
  if (
    typeof year !== "number" ||
    !Number.isInteger(year) ||
    year < 1000 ||
    year > 9999
  )
    return undefined;
  if (month === undefined) return String(year);
  if (
    typeof month !== "number" ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  )
    return undefined;
  const ym = `${year}-${String(month).padStart(2, "0")}`;
  if (day === undefined) return ym;
  if (
    typeof day !== "number" ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > new Date(Date.UTC(year, month, 0)).getUTCDate()
  )
    return undefined;
  return `${ym}-${String(day).padStart(2, "0")}`;
}

/** Lookup is a metadata preview, never proof of DOI registration or ownership. */
export async function lookupDoi(value: string): Promise<DoiMetadata> {
  const doi = normalizeDoi(value);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(
      `https://api.crossref.org/works/${encodeURIComponent(doi)}`,
      {
        headers: {
          accept: "application/json",
          "user-agent": "ZeyUniResearchCenter/1.0",
        },
        redirect: "error",
        signal: controller.signal,
      },
    );
    if (response.status === 404)
      throw new HttpError(
        404,
        "No metadata was found in Crossref. This DOI may belong to another registration agency; you can enter its details manually.",
      );
    if (!response.ok) throw new Error("Crossref unavailable");
    const body = (await response.json()) as { message?: unknown };
    if (
      !body ||
      !body.message ||
      typeof body.message !== "object" ||
      Array.isArray(body.message)
    )
      throw new Error("Invalid Crossref metadata");
    const record = body.message as Record<string, unknown>;
    const metadata: DoiMetadata = {
      doi,
      externalUrl: `https://doi.org/${encodeURI(doi).replaceAll("?", "%3F").replaceAll("#", "%23")}`,
    };
    const fields = {
      title: firstText(record.title),
      abstract: plainText(record.abstract, 20000),
      venue: firstText(record["container-title"]),
      publicationDate: publicationDate(
        record.published ??
          record["published-print"] ??
          record["published-online"] ??
          record.issued,
      ),
    };
    for (const [key, field] of Object.entries(fields))
      if (field) Object.assign(metadata, { [key]: field });
    return metadata;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(
      503,
      controller.signal.aborted
        ? "Crossref lookup timed out. Please try again or enter the details manually."
        : "Crossref metadata is temporarily unavailable. Please try again or enter the details manually.",
    );
  } finally {
    clearTimeout(timeout);
  }
}
