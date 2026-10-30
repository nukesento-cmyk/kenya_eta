import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./supabase/server";
import {
  getStaffRole,
  roleHas,
  type Permission,
  type StaffRole,
} from "./permissions";

export async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/sign-in");
  return data.user;
}

export type AuthUser = Awaited<ReturnType<typeof requireUser>>;

/**
 * For staff pages and actions. Non-staff go to the traveler dashboard;
 * staff whose role lacks the permission go to /admin/no-access.
 * Staff membership lives in the staff_members table
 * (grant with `pnpm --filter @etahelp/db db:grant-staff <email> <role>`).
 */
export async function requireStaff(permission: Permission = "cases.view") {
  const { user } = await requireStaffWithRole(permission);
  return user;
}

export async function requireStaffWithRole(
  /** null: any staff role will do (the page decides what to show). */
  permission: Permission | null = "cases.view",
): Promise<{ user: AuthUser; role: StaffRole }> {
  const user = await requireUser();
  const role = await getStaffRole(user.id);
  // Travelers never learn the staff area exists; staff are told plainly
  // that their role doesn't include the page.
  if (!role) redirect("/dashboard");
  if (permission && !roleHas(role, permission)) redirect("/admin/no-access");

  // Staff can open passport scans and issue refunds, so a password alone
  // isn't enough: they must have passed an authenticator-app check (aal2)
  // in this session. There is deliberately no switch to turn this off.
  const supabase = await createSupabaseServerClient();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") redirect("/staff-verification");

  return { user, role };
}

/**
 * Who is looking at the page, for navigation only — never use this to allow
 * an action (use requireUser / requireStaff for that). Returns null for
 * signed-out visitors instead of redirecting. Cached per request, so several
 * components can call it without extra round trips.
 */
export const getViewer = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const staffRole = await getStaffRole(data.user.id);
  return { email: data.user.email ?? "", staffRole };
});
