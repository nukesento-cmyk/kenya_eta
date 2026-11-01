import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { auditLogs, themeSettings } from "@etahelp/db";
import { db } from "@/lib/db";
import { withDbDeadline } from "@/lib/db-deadline";
import { getActiveBrand } from "@/lib/brand-resolver";
import {
  FALLBACK_MUTED_FOREGROUND,
  THEME_TOKENS,
  checkTheme,
  type ThemeColors,
} from "@/lib/theme-tokens";

export const THEME_CACHE_TAG = "theme";

export class ThemeError extends Error {
  constructor(public problems: string[]) {
    super(problems.join(" "));
  }
}

/** The brand's built-in colours, before any admin changes. */
export function defaultThemeColors(): ThemeColors {
  const c = getActiveBrand().config.colors;
  return { ...c, mutedForeground: c.mutedForeground ?? FALLBACK_MUTED_FOREGROUND };
}

/**
 * Colours in use: brand defaults plus whatever an admin saved. Cached and
 * refreshed when the Appearance page saves. Falls back to the defaults if
 * the database isn't reachable (e.g. during a build without one).
 */
export async function getThemeColors(): Promise<ThemeColors> {
  "use cache";
  cacheTag(THEME_CACHE_TAG);
  cacheLife("hours");

  const defaults = defaultThemeColors();
  try {
    const [row] = await withDbDeadline(
      db
        .select({ colors: themeSettings.colors })
        .from(themeSettings)
        .where(eq(themeSettings.brandSlug, getActiveBrand().slug))
        .limit(1),
      "theme colours",
    );
    if (!row) return defaults;
    const merged = { ...defaults };
    for (const t of THEME_TOKENS) {
      const v = row.colors[t.key];
      if (typeof v === "string") merged[t.key] = v;
    }
    // Never serve a combination that fails the readability checks.
    return checkTheme(merged).ok ? merged : defaults;
  } catch {
    return defaults;
  }
}

export async function saveThemeColors(actorUserId: string, colors: ThemeColors) {
  const normalized = Object.fromEntries(
    THEME_TOKENS.map((t) => [t.key, (colors[t.key] ?? "").trim().toLowerCase()]),
  ) as ThemeColors;
  const check = checkTheme(normalized);
  if (!check.ok) throw new ThemeError(check.problems);

  const slug = getActiveBrand().slug;
  await db.transaction(async (tx) => {
    await tx
      .insert(themeSettings)
      .values({ brandSlug: slug, colors: normalized, updatedByUserId: actorUserId })
      .onConflictDoUpdate({
        target: themeSettings.brandSlug,
        set: { colors: normalized, updatedByUserId: actorUserId, updatedAt: new Date() },
      });
    await tx.insert(auditLogs).values({
      actorUserId,
      action: "settings.theme_changed",
      targetType: "brand",
      metadata: { brand: slug, colors: normalized },
    });
  });
}

export async function resetThemeColors(actorUserId: string) {
  const slug = getActiveBrand().slug;
  await db.transaction(async (tx) => {
    // Colours only: an uploaded logo stays.
    await tx
      .update(themeSettings)
      .set({ colors: {}, updatedByUserId: actorUserId, updatedAt: new Date() })
      .where(eq(themeSettings.brandSlug, slug));
    await tx.insert(auditLogs).values({
      actorUserId,
      action: "settings.theme_reset",
      targetType: "brand",
      metadata: { brand: slug },
    });
  });
}
