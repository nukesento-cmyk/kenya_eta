import "./load-env"; // reads DATABASE_URL from apps/web/.env.local if not set
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sslFor } from "./ssl";
import { eq, and } from "drizzle-orm";
import { brands, priceVersions, serviceCatalog } from "./schema";

const PRICES: Record<string, number> = {
  guided_self_service: 250000,   // KES 2,500.00
  assisted_preparation: 500000,  // KES 5,000.00
  complex_coordination: 800000,  // KES 8,000.00
};

async function seed() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL required");
  const client = postgres(url, { max: 1, ssl: sslFor(url) });
  const db = drizzle(client);
  try {
    for (const brandSlug of ["etahelp", "kenyaeta"]) {
      const [brand] = await db
        .select({ id: brands.id })
        .from(brands)
        .where(eq(brands.slug, brandSlug))
        .limit(1);
      if (!brand) continue;

      for (const [code, amountMinor] of Object.entries(PRICES)) {
        const [svc] = await db
          .select({ id: serviceCatalog.id })
          .from(serviceCatalog)
          .where(eq(serviceCatalog.code, code))
          .limit(1);
        if (!svc) continue;

        const existing = await db
          .select({ id: priceVersions.id })
          .from(priceVersions)
          .where(
            and(
              eq(priceVersions.brandId, brand.id),
              eq(priceVersions.serviceCatalogId, svc.id),
            ),
          )
          .limit(1);

        if (existing.length === 0) {
          await db.insert(priceVersions).values({
            brandId: brand.id,
            serviceCatalogId: svc.id,
            amountMinor,
            currency: "KES",
          });
        }
      }
    }
    console.log("Prices seeded.");
  } finally {
    await client.end();
  }
}
seed().catch((err) => {
  console.error(err);
  process.exit(1);
});