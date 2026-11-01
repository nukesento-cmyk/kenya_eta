// The site logo an admin can upload in Staff → Appearance. Stored on the brand's
// theme_settings row (small files only) and served from /brand-logo. With no
// upload, the site shows the brand name as a serif wordmark instead.
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { auditLogs, themeSettings } from "@etahelp/db";
import { db } from "@/lib/db";
import { withDbDeadline } from "@/lib/db-deadline";
import { getActiveBrand } from "@/lib/brand-resolver";
import { THEME_CACHE_TAG } from "./theme";
import { LOGO_MAX_BYTES, detectLogoType, unsafeSvgReason } from "./logo-file";

export { LOGO_MAX_BYTES };


export class LogoError extends Error {}

/** URL of the uploaded logo (versioned so browsers refetch after a change), or null for the wordmark. */
export async function getSiteLogoUrl(): Promise<string | null> {
  "use cache";
  cacheTag(THEME_CACHE_TAG);
  cacheLife("hours");
  try {
    const [row] = await withDbDeadline(
      db
        .select({ updatedAt: themeSettings.logoUpdatedAt, type: themeSettings.logoType })
        .from(themeSettings)
        .where(eq(themeSettings.brandSlug, getActiveBrand().slug))
        .limit(1),
      "site logo",
    );
    if (!row?.type || !row.updatedAt) return null;
    return `/brand-logo?v=${row.updatedAt.getTime().toString(36)}`;
  } catch {
    // No database (e.g. during a build): fall back to the wordmark.
    return null;
  }
}

export async function getSiteLogoFile(): Promise<{ bytes: Buffer; type: string } | null> {
  const [row] = await db
    .select({ data: themeSettings.logoData, type: themeSettings.logoType })
    .from(themeSettings)
    .where(eq(themeSettings.brandSlug, getActiveBrand().slug))
    .limit(1);
  if (!row?.data || !row.type) return null;
  return { bytes: Buffer.from(row.data, "base64"), type: row.type };
}

export async function saveSiteLogo(actorUserId: string, file: File) {
  if (file.size === 0) throw new LogoError("Choose a logo file first.");
  if (file.size > LOGO_MAX_BYTES) throw new LogoError("The logo must be 200 KB or smaller. Export a smaller PNG or an SVG.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectLogoType(bytes);
  if (!type) throw new LogoError("Use an SVG, PNG, WebP or JPEG file.");
  if (type === "image/svg+xml") {
    const reason = unsafeSvgReason(new TextDecoder().decode(bytes));
    if (reason) throw new LogoError(`This SVG contains ${reason}, which aren't allowed. Export it as a plain SVG or a PNG.`);
  }

  const slug = getActiveBrand().slug;
  const now = new Date();
  const values = {
    logoData: Buffer.from(bytes).toString("base64"),
    logoType: type,
    logoUpdatedAt: now,
    updatedByUserId: actorUserId,
    updatedAt: now,
  };
  await db.transaction(async (tx) => {
    await tx
      .insert(themeSettings)
      .values({ brandSlug: slug, ...values })
      .onConflictDoUpdate({ target: themeSettings.brandSlug, set: values });
    await tx.insert(auditLogs).values({
      actorUserId,
      action: "settings.logo_changed",
      targetType: "brand",
      metadata: { brand: slug, type, bytes: bytes.length },
    });
  });
}

export async function removeSiteLogo(actorUserId: string) {
  const slug = getActiveBrand().slug;
  await db.transaction(async (tx) => {
    await tx
      .update(themeSettings)
      .set({ logoData: null, logoType: null, logoUpdatedAt: null, updatedByUserId: actorUserId, updatedAt: new Date() })
      .where(eq(themeSettings.brandSlug, slug));
    await tx.insert(auditLogs).values({
      actorUserId,
      action: "settings.logo_removed",
      targetType: "brand",
      metadata: { brand: slug },
    });
  });
}
