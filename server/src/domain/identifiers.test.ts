import { describe, expect, it } from "vitest";
import { normalizeDoi, normalizeOrcid } from "./identifiers.js";

describe("DOI normalization", () => {
  it.each([
    [" 10.1000/AbC ", "10.1000/abc"],
    ["doi:10.1000/ABC", "10.1000/abc"],
    ["https://doi.org/10.1000/AbC%2Fdef", "10.1000/abc/def"],
    ["http://dx.doi.org/10.1000/AbC", "10.1000/abc"],
    ["10.1000/foo(bar);x?y#z", "10.1000/foo(bar);x?y#z"],
  ])("canonicalizes %s", (input, output) =>
    expect(normalizeDoi(input)).toBe(output),
  );
  it.each([
    "",
    "10.1/x",
    "10.1000/",
    "10.1000/has space",
    "https://evil.test/10.1000/a",
    "https://doi.org.evil.test/10.1000/a",
    "https://user@doi.org/10.1000/a",
    "https://doi.org:444/10.1000/a",
    "https://doi.org/10.1000/a?x=1",
    "https://doi.org/10.1000/%ZZ",
    "10.1000/a\nhi",
    "https://doi.org/10.1000/ab\ncd",
    "https://doi.org/10.1000/has%20space",
  ])("rejects malformed or unsafe %s", (input) =>
    expect(() => normalizeDoi(input)).toThrow(),
  );
});

describe("ORCID normalization", () => {
  it.each([
    ["0000-0002-1825-0097", "0000-0002-1825-0097"],
    [" https://orcid.org/0000-0002-1694-233X ", "0000-0002-1694-233X"],
    ["0000000218250097", "0000-0002-1825-0097"],
    ["0000-0002-1694-233x", "0000-0002-1694-233X"],
  ])("canonicalizes %s", (input, output) =>
    expect(normalizeOrcid(input)).toBe(output),
  );
  it.each([
    "",
    "0000-0002-1825-0098",
    "0000-0002-1694-2330",
    "https://orcid.org.evil.test/0000-0002-1825-0097",
    "https://orcid.org/0000-0002-1825-0097?foo=bar",
    "0000--000218250097",
    "https://user@orcid.org/0000-0002-1825-0097",
  ])("rejects malformed/checksum-invalid %s", (input) =>
    expect(() => normalizeOrcid(input)).toThrow(),
  );
});
