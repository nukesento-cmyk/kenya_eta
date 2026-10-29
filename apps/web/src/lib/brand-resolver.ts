// apps/web/src/lib/brand-resolver.ts
import { seeds } from "@etahelp/brand";
import type { BrandConfig } from "@etahelp/validation";

export interface ActiveBrand {
  slug: string;
  config: BrandConfig;
}

// Phase 1: brand determined by env var (set in .env.local or deployment)
// Phase 5: replace with DB lookup + middleware
const ACTIVE_SLUG = (process.env.ACTIVE_BRAND_SLUG ?? "etahelp") as keyof typeof seeds;

export function getActiveBrand(): ActiveBrand {
  const config = seeds[ACTIVE_SLUG] ?? seeds.etahelp;
  return { slug: ACTIVE_SLUG, config };
}