"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import type { StaffRole } from "@/lib/permissions";
import {
  StaffAdminError,
  isStaffRole,
  resetStaffAuthenticator,
  setStaffRole,
} from "@/features/admin/staff";

function back(message?: { error?: string; done?: string }): never {
  revalidatePath("/admin/staff");
  const q = message?.error
    ? `?error=${encodeURIComponent(message.error)}`
    : message?.done
      ? `?done=${encodeURIComponent(message.done)}`
      : "";
  redirect(`/admin/staff${q}`);
}

export async function setRoleAction(formData: FormData) {
  const user = await requireStaff("staff.manage");
  const email = String(formData.get("email") ?? "");
  const roleValue = String(formData.get("role") ?? "");
  if (roleValue !== "none" && !isStaffRole(roleValue)) back({ error: "Choose a role." });

  try {
    await setStaffRole({
      actorUserId: user.id,
      email,
      role: roleValue === "none" ? null : (roleValue as StaffRole),
    });
  } catch (err) {
    if (err instanceof StaffAdminError) back({ error: err.message });
    throw err;
  }
  back({ done: roleValue === "none" ? `Removed ${email} from staff.` : `${email} is now ${roleValue}.` });
}

export async function resetAuthenticatorAction(formData: FormData) {
  const user = await requireStaff("staff.manage");
  const userId = String(formData.get("userId") ?? "");
  const email = String(formData.get("email") ?? "");
  try {
    await resetStaffAuthenticator({ actorUserId: user.id, userId });
  } catch (err) {
    if (err instanceof StaffAdminError) back({ error: err.message });
    throw err;
  }
  back({ done: `${email} will set up a new authenticator on their next visit.` });
}
