import { HttpError } from "../utils/http.js";

function identifierPath(value: string, hosts: string[], kind: string): string {
  if (/\p{Cc}/u.test(value)) throw new HttpError(422, `Enter a valid ${kind}.`);
  if (!/^https?:\/\//i.test(value)) return value;
  try {
    const url = new URL(value);
    if (
      !hosts.includes(url.hostname.toLowerCase()) ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash
    )
      throw new Error("Unsupported identifier URL");
    return decodeURIComponent(url.pathname.slice(1));
  } catch {
    throw new HttpError(
      422,
      `Enter a valid ${kind} or official identifier URL.`,
    );
  }
}

/** Syntax validation does not establish registration or ownership. */
export function normalizeDoi(value: string): string {
  const doi = identifierPath(
    value.trim().replace(/^doi:\s*/i, ""),
    ["doi.org", "dx.doi.org"],
    "DOI",
  );
  if (!/^10\.\d{4,9}\/[^\s\p{Cc}]+$/u.test(doi))
    throw new HttpError(422, "Enter a valid DOI, for example 10.1000/example.");
  return doi.toLowerCase();
}

/** ISO/IEC 7064 MOD 11-2 checksum; manual entry remains self-reported. */
export function normalizeOrcid(value: string): string {
  const candidate = identifierPath(value.trim(), ["orcid.org"], "ORCID");
  if (!/^(?:\d{4}-\d{4}-\d{4}-\d{3}[\dXx]|\d{15}[\dXx])$/.test(candidate))
    throw new HttpError(422, "Enter a valid ORCID iD.");
  const compact = candidate.replaceAll("-", "").toUpperCase();
  let total = 0;
  for (const digit of compact.slice(0, 15)) total = (total + Number(digit)) * 2;
  const check = (12 - (total % 11)) % 11;
  if (compact[15] !== (check === 10 ? "X" : String(check)))
    throw new HttpError(
      422,
      "The ORCID checksum is invalid. Check the identifier.",
    );
  return compact.match(/.{4}/g)!.join("-");
}
