"use server";

import { redirect } from "next/navigation";
import { OrgError } from "@/features/org/organizations";
import { respondToConfirmation } from "@/features/org/cases";
import { looksLikeToken } from "@/lib/org/consent";

/** The traveler's answer. No account needed: the emailed link is the proof. */
export async function respondAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (!looksLikeToken(token)) redirect("/");
  const decision = formData.get("decision") === "decline" ? "decline" : "confirm";
  try {
    await respondToConfirmation(token, decision, String(formData.get("reason") ?? ""));
  } catch (err) {
    if (err instanceof OrgError) redirect(`/confirm/${token}?error=${encodeURIComponent(err.message)}`);
    throw err;
  }
  redirect(`/confirm/${token}`);
}
