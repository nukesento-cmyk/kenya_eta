"use server";

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { THEME_TOKENS, type ThemeColors } from "@/lib/theme-tokens";
import {
  THEME_CACHE_TAG,
  ThemeError,
  resetThemeColors,
  saveThemeColors,
} from "@/features/settings/theme";

export async function saveThemeAction(formData: FormData) {
  const user = await requireStaff("settings.manage");
  const colors = Object.fromEntries(
    THEME_TOKENS.map((t) => [t.key, String(formData.get(t.key) ?? "")]),
  ) as ThemeColors;
  try {
    await saveThemeColors(user.id, colors);
  } catch (err) {
    if (err instanceof ThemeError) {
      redirect(`/admin/appearance?error=${encodeURIComponent(err.message)}`);
    }
    throw err;
  }
  updateTag(THEME_CACHE_TAG);
  redirect("/admin/appearance?saved=1");
}

export async function resetThemeAction() {
  const user = await requireStaff("settings.manage");
  await resetThemeColors(user.id);
  updateTag(THEME_CACHE_TAG);
  redirect("/admin/appearance?reset=1");
}
