"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AccountDeletionError, deleteAccount } from "@/features/account/delete";
import { isEmail } from "@/lib/email-settings";

export async function deleteAccountAction(formData: FormData) {
  const user = await requireUser();
  if (String(formData.get("confirm") ?? "").trim() !== "DELETE") {
    redirect(`/account?error=${encodeURIComponent('Type DELETE to confirm.')}`);
  }

  try {
    await deleteAccount(user.id);
  } catch (err) {
    if (err instanceof AccountDeletionError) {
      redirect(`/account?error=${encodeURIComponent(err.message)}`);
    }
    throw err;
  }

  // The sign-in no longer exists; clear this browser's session cookies too.
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut().catch(() => {});
  redirect("/account-deleted");
}


/**
 * Starts a change of sign-in email. Supabase emails a confirmation link
 * (to both the old and new address when secure email change is on); the
 * change only happens once confirmed, and a database trigger then updates
 * the address we send notifications to.
 */
export async function changeEmailAction(formData: FormData) {
  const user = await requireUser();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!isEmail(email)) {
    redirect(`/account?emailError=${encodeURIComponent("Enter a valid email address.")}#email`);
  }
  if (email === user.email?.toLowerCase()) {
    redirect(`/account?emailError=${encodeURIComponent("That's already your email address.")}#email`);
  }

  const supabase = await createSupabaseServerClient();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: `${origin}/callback?next=${encodeURIComponent("/account")}` },
  );
  if (error) {
    redirect(`/account?emailError=${encodeURIComponent(error.message)}#email`);
  }
  redirect(`/account?emailPending=${encodeURIComponent(email)}#email`);
}
