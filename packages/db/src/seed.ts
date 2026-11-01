import "./load-env"; // reads DATABASE_URL from apps/web/.env.local if not set
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sslFor } from "./ssl";
import { brands, brandDomains, serviceCatalog } from "./schema";
import { seeds, brandDomains as domainMap } from "@etahelp/brand";
import { brandConfigSchema } from "@etahelp/validation";
import { eq } from "drizzle-orm";

async function seed() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");

  const client = postgres(url, { max: 1, ssl: sslFor(url) });
  const db = drizzle(client);

  try {
    // 1. Validate every seed before touching the database
    for (const [slug, config] of Object.entries(seeds)) {
      const result = brandConfigSchema.safeParse(config);
      if (!result.success) {
        throw new Error(
          `Seed "${slug}" failed validation: ${result.error.message}`,
        );
      }
    }

    // 2. Upsert brands
    for (const [slug, config] of Object.entries(seeds)) {
      await db
        .insert(brands)
        .values({
          slug,
          name: config.displayName,
          status: "testing",
          config,
        })
        .onConflictDoUpdate({
          target: brands.slug,
          set: { name: config.displayName, config },
        });
    }

    // 3. Upsert domains
    for (const [slug, domains] of Object.entries(domainMap)) {
      const [brand] = await db
        .select({ id: brands.id })
        .from(brands)
        .where(eq(brands.slug, slug))
        .limit(1);

      if (!brand) throw new Error(`Brand "${slug}" not found after insert`);

      for (const d of domains) {
        await db
          .insert(brandDomains)
          .values({
            brandId: brand.id,
            domain: d.domain,
            isPrimary: d.isPrimary,
          })
          .onConflictDoNothing({ target: brandDomains.domain });
      }
    }

    // 4. Ensure the service catalog has the three tiers
    const services = [
      { code: "guided_self_service", name: "Guided self-service preparation" },
      { code: "assisted_preparation", name: "Assisted preparation and review" },
      { code: "complex_coordination", name: "Complex case coordination" },
    ];
    for (const s of services) {
      await db
        .insert(serviceCatalog)
        .values(s)
        .onConflictDoNothing({ target: serviceCatalog.code });
    }

    console.log("Seed complete.");
  } finally {
    await client.end();
  }
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});