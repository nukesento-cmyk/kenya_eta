"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AccountDeletionError, deleteAccount } from "@/features/account/delete";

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
