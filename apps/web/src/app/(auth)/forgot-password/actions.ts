"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { friendlyAuthError } from "../_components/auth-errors";

export async function forgotPasswordAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const supabase = await createSupabaseServerClient();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/callback?next=/reset-password`,
  });

  if (error) {
    redirect(`/forgot-password?error=${encodeURIComponent(friendlyAuthError("forgotPasswordAction", error))}`);
  }
  // Same message whether or not the address has an account (no account probing).
  redirect(
    `/forgot-password?message=${encodeURIComponent("If that email has an account, a reset link is on its way. Check your inbox.")}`,
  );
}