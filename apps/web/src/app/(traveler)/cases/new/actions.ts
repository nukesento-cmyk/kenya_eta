"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getActiveBrand } from "@/lib/brand-resolver";
import { createCase, getBrandIdBySlug } from "@/features/cases/service";

// Must match service_catalog.code and requirement_sets.service_code.
const SERVICE_CODES = new Set([
  "guided_self_service",
  "assisted_preparation",
  "complex_coordination",
]);

export async function createCaseAction(formData: FormData) {
  const user = await requireUser();
  const serviceCode = String(formData.get("serviceCode") ?? "");
  if (!SERVICE_CODES.has(serviceCode)) {
    redirect("/cases/new?error=Unknown+service");
  }

  const { slug } = getActiveBrand();
  const brandId = await getBrandIdBySlug(slug);
  if (!brandId) {
    throw new Error(
      `Brand "${slug}" is not in the database. Run pnpm db:seed:all first.`,
    );
  }

  const row = await createCase({ ownerUserId: user.id, brandId, serviceCode });
  redirect(`/cases/${row.id}`);
}
