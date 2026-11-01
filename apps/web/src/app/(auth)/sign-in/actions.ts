"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { friendlyAuthError } from "../_components/auth-errors";

export async function signInAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  // Only same-site paths: "/cases/1" yes, "https://evil.example" or "//evil" no.
  const requested = String(formData.get("next") ?? "");
  const next =
    requested.startsWith("/") && !requested.startsWith("//") && !requested.startsWith("/\\")
      ? requested
      : "/dashboard";

  // Must match the variables lib/supabase/server.ts actually uses.
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    console.error("[signInAction] Supabase env vars missing. Check apps/web/.env.local and restart dev.");
    redirect("/sign-in?error=Server+misconfigured");
  }

  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const message = friendlyAuthError("signInAction", error);
    redirect(`/sign-in?error=${encodeURIComponent(message)}&next=${encodeURIComponent(next)}`);
  }

  if (!data.session) {
    console.error("[signInAction] no session after successful auth call");
    redirect("/sign-in?error=No+session+returned");
  }

  redirect(next);
}