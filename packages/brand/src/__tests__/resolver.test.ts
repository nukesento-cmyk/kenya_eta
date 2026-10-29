import { describe, it, expect } from "vitest";
import { resolveBrandFromHost } from "../resolver";
import { brandDomains } from "../domains";
import { seeds } from "../seeds";
import { brandConfigSchema } from "@etahelp/validation";

describe("brand resolver", () => {
  it("resolves the primary domain", () => {
    const r = resolveBrandFromHost("etahelp.com", brandDomains);
    expect(r?.slug).toBe("etahelp");
    expect(r?.isPrimary).toBe(true);
  });

  it("resolves the www domain", () => {
    const r = resolveBrandFromHost("www.etahelp.com", brandDomains);
    expect(r?.slug).toBe("etahelp");
  });

  it("returns null for unknown host", () => {
    expect(resolveBrandFromHost("unknown.example", brandDomains)).toBeNull();
  });

  it("validates every seed against the schema", () => {
    for (const [slug, config] of Object.entries(seeds)) {
      const result = brandConfigSchema.safeParse(config);
      expect(result.success, `seed ${slug} must validate`).toBe(true);
    }
  });
});