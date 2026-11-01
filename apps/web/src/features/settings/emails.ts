import { inArray } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { appSettings, auditLogs } from "@etahelp/db";
import { db } from "@/lib/db";
import { withDbDeadline } from "@/lib/db-deadline";
import { getActiveBrand } from "@/lib/brand-resolver";
import {
  EMAIL_SETTINGS,
  isEmail,
  resolveEmailSettings,
  type EmailSettingKey,
} from "@/lib/email-settings";

export const EMAIL_SETTINGS_CACHE_TAG = "email-settings";
const KEYS = EMAIL_SETTINGS.map((s) => s.key);

async function loadSaved(): Promise<Record<string, string>> {
  try {
    const rows = await db
      .select({ key: appSettings.key, value: appSettings.value })
      .from(appSettings)
      .where(inArray(appSettings.key, KEYS));
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  } catch {
    // No database (e.g. a build without one): use the .env defaults.
    return {};
  }
}

/** Addresses, with where each came from. Uncached: for the admin page. */
export async function getEmailSettingsDetail() {
  return resolveEmailSettings(await loadSaved(), process.env, getActiveBrand().config.supportEmail);
}

/**
 * The addresses in use everywhere else. Cached, and refreshed as soon as an
 * admin saves new ones.
 */
export async function getEmailSettings() {
  "use cache";
  cacheTag(EMAIL_SETTINGS_CACHE_TAG);
  cacheLife("hours");
  const saved = await withDbDeadline(loadSaved(), "email settings").catch(
    (): Record<string, string> => ({}),
  );
  return resolveEmailSettings(saved, process.env, getActiveBrand().config.supportEmail).values;
}

export class EmailSettingsError extends Error {}

/** Saves admin overrides. An empty value removes the override (back to .env). */
export async function saveEmailSettings(actorUserId: string, input: Record<EmailSettingKey, string>) {
  const bad = EMAIL_SETTINGS.filter((s) => input[s.key] && !isEmail(input[s.key]));
  if (bad.length > 0) {
    throw new EmailSettingsError(`Check ${bad.map((s) => s.label.toLowerCase()).join(" and ")}: that isn't a valid email address.`);
  }

  const before = await loadSaved();
  const changes: Record<string, { from: string | null; to: string | null }> = {};
  await db.transaction(async (tx) => {
    for (const s of EMAIL_SETTINGS) {
      const value = input[s.key].trim().toLowerCase();
      const previous = before[s.key] ?? null;
      if ((value || null) === previous) continue;
      changes[s.key] = { from: previous, to: value || null };
      if (value) {
        await tx
          .insert(appSettings)
          .values({ key: s.key, value, updatedByUserId: actorUserId })
          .onConflictDoUpdate({
            target: appSettings.key,
            set: { value, updatedByUserId: actorUserId, updatedAt: new Date() },
          });
      } else {
        await tx.delete(appSettings).where(inArray(appSettings.key, [s.key]));
      }
    }
    if (Object.keys(changes).length > 0) {
      await tx.insert(auditLogs).values({
        actorUserId,
        action: "settings.emails_changed",
        targetType: "settings",
        metadata: changes,
      });
    }
  });
  return Object.keys(changes).length;
}
