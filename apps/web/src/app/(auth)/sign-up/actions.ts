"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { profiles } from "@etahelp/db";
import { db } from "@/lib/db";
import { LEGAL_VERSION } from "@/lib/legal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { friendlyAuthError } from "../_components/auth-errors";

export async function signUpAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("fullName") ?? "");

  if (formData.get("acceptTerms") !== "on") {
    redirect(
      `/sign-up?error=${encodeURIComponent("Please accept the Terms of Service and Privacy Notice to continue.")}`,
    );
  }

  const supabase = await createSupabaseServerClient();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/callback`,
      data: { full_name: fullName },
    },
  });

  if (error) {
    redirect(`/sign-up?error=${encodeURIComponent(friendlyAuthError("signUpAction", error))}`);
  }

  // The auth trigger has already created the profile row; record which
  // version of the Terms + Privacy Notice this person accepted.
  if (data.user) {
    await db
      .update(profiles)
      .set({ termsVersion: LEGAL_VERSION, termsAcceptedAt: new Date() })
      .where(eq(profiles.id, data.user.id));
  }

  redirect("/verify-email");
}
