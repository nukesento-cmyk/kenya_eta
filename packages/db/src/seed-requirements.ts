import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { requirementSets, requirementVersions } from "./schema";
import type { RequirementDefinition } from "@etahelp/validation";

const kenyaEtaV1: RequirementDefinition = {
  schemaVersion: 1,
  serviceCode: "kenya_eta",
  title: "Kenya eTA Application",
  questions: [
    {
      id: "full_name",
      type: "text",
      label: "Full name (as on passport)",
      required: true,
      minLength: 2,
      maxLength: 200,
    },
    {
      id: "email",
      type: "email",
      label: "Contact email",
      required: true,
    },
    {
      id: "phone",
      type: "phone",
      label: "Contact telephone",
      required: true,
    },
    {
      id: "date_of_birth",
      type: "date",
      label: "Date of birth",
      required: true,
    },
    {
      id: "passport_number",
      type: "text",
      label: "Passport number",
      required: true,
      minLength: 6,
      maxLength: 20,
    },
    {
      id: "nationality",
      type: "country",
      label: "Nationality",
      required: true,
    },
    {
      id: "country_of_residence",
      type: "country",
      label: "Country of residence",
      required: true,
    },
    {
      id: "purpose_of_travel",
      type: "select",
      label: "Purpose of travel",
      required: true,
      options: [
        { value: "tourism", label: "Tourism" },
        { value: "business", label: "Business" },
        { value: "transit", label: "Transit" },
        { value: "family", label: "Family visit" },
      ],
    },
    {
      id: "business_details",
      type: "text",
      label: "Business details (company, contact)",
      required: true,
      helpText: "Provide the company name and a contact person.",
      visibleWhen: {
        field: "purpose_of_travel",
        operator: "eq",
        value: "business",
      },
    },
    {
      id: "planned_arrival_date",
      type: "date",
      label: "Planned arrival date",
      required: true,
    },
    {
      id: "planned_departure_date",
      type: "date",
      label: "Planned departure date",
      required: true,
    },
    {
      id: "accommodation_booked",
      type: "boolean",
      label: "Do you have an accommodation booking?",
      required: true,
    },
    {
      id: "accommodation_name",
      type: "text",
      label: "Accommodation name and address",
      required: true,
      visibleWhen: {
        field: "accommodation_booked",
        operator: "eq",
        value: true,
      },
    },
    {
      id: "passport_scan",
      type: "file",
      label: "Passport scan",
      required: true,
      allowedMimeTypes: ["image/jpeg", "image/png", "application/pdf"],
      maxSizeBytes: 5 * 1024 * 1024,
      maxFiles: 1,
    },
  ],
};

async function seed() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");

  const client = postgres(url, { max: 1 });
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

    await db
      .insert(requirementVersions)
      .values({
        requirementSetId: set.id,
        version: 1,
        status: "published",
        definition: kenyaEtaV1,
        publishedAt: new Date(),
      })
      .onConflictDoNothing({
        target: [
          requirementVersions.requirementSetId,
          requirementVersions.version,
        ],
      });

    console.log("Requirement version seeded.");
  } finally {
    await client.end();
  }
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});