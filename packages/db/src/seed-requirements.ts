import "./load-env"; // reads DATABASE_URL from apps/web/.env.local if not set
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { sslFor } from "./ssl";
import { requirementSets, requirementVersions } from "./schema";
import {
  requirementDefinitionSchema,
  validateConditionReferences,
  type RequirementDefinition,
} from "@etahelp/validation";
import { kenyaEtaV1, kenyaEtaV2, kenyaEtaV3 } from "./requirements/kenya-eta";

// Every version ever published, oldest first. Published versions are never
// edited: cases keep the version they started with, and new cases get the
// newest one.
const VERSIONS: { version: number; definition: RequirementDefinition }[] = [
  { version: 1, definition: kenyaEtaV1 },
  { version: 2, definition: kenyaEtaV2 },
  { version: 3, definition: kenyaEtaV3 },
];

async function seed() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");

  for (const { version, definition } of VERSIONS) {
    const parsed = requirementDefinitionSchema.safeParse(definition);
    const refIssues = validateConditionReferences(definition);
    if (!parsed.success || refIssues.length) {
      throw new Error(
        `Kenya eTA v${version} is invalid: ${JSON.stringify(parsed.error?.issues ?? refIssues)}`,
      );
    }
  }

  const client = postgres(url, { max: 1, ssl: sslFor(url) });
  const db = drizzle(client);

  try {
    const [set] = await db
      .insert(requirementSets)
      .values({
        serviceCode: "kenya_eta",
        countryCode: "KE",
        name: "Kenya eTA",
      })
      .onConflictDoUpdate({
        target: [requirementSets.serviceCode, requirementSets.countryCode],
        set: { name: "Kenya eTA" },
      })
      .returning();

    for (const { version, definition } of VERSIONS) {
      const inserted = await db
        .insert(requirementVersions)
        .values({
          requirementSetId: set.id,
          version,
          status: "published",
          definition,
          publishedAt: new Date(),
        })
        .onConflictDoNothing({
          target: [requirementVersions.requirementSetId, requirementVersions.version],
        })
        .returning({ id: requirementVersions.id });
      console.log(`Kenya eTA v${version}: ${inserted.length ? "published" : "already there"}`);
    }
  } finally {
    await client.end();
  }
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
