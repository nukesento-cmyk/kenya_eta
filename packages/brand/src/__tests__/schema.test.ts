import { describe, it, expect } from "vitest";
import { brandDomains } from "../domains";
import { seeds } from "../seeds";

describe("brand domain map", () => {
  it("has domains for every seeded brand, and no domains for unknown brands", () => {
    expect(Object.keys(brandDomains).sort()).toEqual(Object.keys(seeds).sort());
  });

  it("gives every brand exactly one primary domain", () => {
    for (const [slug, domains] of Object.entries(brandDomains)) {
      const primaries = domains.filter((d) => d.isPrimary);
      expect(primaries, `${slug} needs exactly one primary domain`).toHaveLength(1);
    }
  });

  it("never maps one domain to two brands", () => {
    const all = Object.values(brandDomains).flat().map((d) => d.domain);
    expect(new Set(all).size).toBe(all.length);
  });

  it("uses lowercase hostnames without scheme, path or port", () => {
    for (const { domain } of Object.values(brandDomains).flat()) {
      expect(domain).toMatch(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/);
    }
  });
});
