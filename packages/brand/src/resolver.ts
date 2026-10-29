export interface ResolvedBrand {
    slug: string;
    domain: string;
    isPrimary: boolean;
  }
  
  // Pure resolver: given a host and a domain map, return the brand slug.
  // The actual DB-backed lookup lives in packages/db/seed.
  export function resolveBrandFromHost(
    host: string,
    domainMap: Record<string, { domain: string; isPrimary: boolean }[]>,
  ): ResolvedBrand | null {
    const normalized = host.toLowerCase().split(":")[0];
    for (const [slug, domains] of Object.entries(domainMap)) {
      for (const entry of domains) {
        if (entry.domain === normalized) {
          return { slug, domain: entry.domain, isPrimary: entry.isPrimary };
        }
      }
    }
    return null;
  }