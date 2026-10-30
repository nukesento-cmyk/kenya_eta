"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { EMAIL_SETTINGS, type EmailSettingKey } from "@/lib/email-settings";
import {
  EMAIL_SETTINGS_CACHE_TAG,
  EmailSettingsError,
  saveEmailSettings,
} from "@/features/settings/emails";

export async function saveEmailSettingsAction(formData: FormData) {
  const user = await requireStaff("settings.manage");
  const input = Object.fromEntries(
    EMAIL_SETTINGS.map((s) => [s.key, String(formData.get(s.key) ?? "").trim()]),
  ) as Record<EmailSettingKey, string>;
  let changed = 0;
  try {
    changed = await saveEmailSettings(user.id, input);
  } catch (err) {
    if (err instanceof EmailSettingsError) {
      redirect(`/admin/emails?error=${encodeURIComponent(err.message)}`);
    }
    throw err;
  }
  updateTag(EMAIL_SETTINGS_CACHE_TAG);
  redirect(changed ? "/admin/emails?saved=1" : "/admin/emails?unchanged=1");
}
