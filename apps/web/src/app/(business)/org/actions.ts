"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { LEGAL_VERSION } from "@/lib/legal";
import { requireUser } from "@/lib/auth";
import {
  acceptInvite,
  assertMemberOf,
  changeMemberRole,
  createOrganization,
  getInviteByToken,
  inviteMember,
  ORG_COOKIE,
  OrgError,
  removeMember,
  revokeInvite,
} from "@/features/org/organizations";
import { createOrgCase, importOrgCases } from "@/features/org/cases";
import { startInvoicePayment } from "@/features/org/billing";

/** Work in this organisation from now on (for people in several). */
async function rememberOrganization(organizationId: string) {
  (await cookies()).set(ORG_COOKIE, organizationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function switchOrganizationAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("organizationId") ?? "");
  await attempt("/org", () => assertMemberOf(user.id, id));
  await rememberOrganization(id);
  go("/org");
}

/** Pay an issued invoice by card or mobile money (Paystack). */
export async function payInvoiceAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("invoiceId") ?? "");
  const url = await attempt(`/org/billing/invoices/${id}`, () =>
    startInvoicePayment({ id: user.id, email: user.email ?? "" }, id, LEGAL_VERSION),
  );
  redirect(url);
}

function go(path: string, params: { error?: string; done?: string } = {}): never {
  revalidatePath("/org", "layout");
  const q = new URLSearchParams(params as Record<string, string>).toString();
  redirect(q ? `${path}?${q}` : path);
}

const field = (f: FormData, k: string) => String(f.get(k) ?? "");

async function attempt<T>(path: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof OrgError) go(path, { error: err.message });
    throw err;
  }
}

export async function createOrganizationAction(formData: FormData) {
  const user = await requireUser();
  const from = field(formData, "from") === "new" ? "/org/new" : "/org";
  const id = await attempt(from, () => createOrganization(user.id, { name: field(formData, "name"), kind: field(formData, "kind") }));
  await rememberOrganization(id);
  go("/org", { done: "Your business account is ready. Invite your team, or start your first case." });
}

/** Accepting from /org (matched by email) or from the invitation link. */
export async function acceptInviteAction(formData: FormData) {
  const user = await requireUser();
  let inviteId = field(formData, "inviteId");
  const token = field(formData, "token");
  const from = token ? `/org/invite/${token}` : "/org";
  if (token) {
    const invite = await getInviteByToken(token);
    if (!invite) go(from, { error: "This invitation link isn't valid." });
    inviteId = invite.id;
  }
  const joined = await attempt(from, () => acceptInvite({ id: user.id, email: user.email ?? "" }, inviteId));
  await rememberOrganization(joined);
  go("/org", { done: "You've joined the organisation." });
}

export async function inviteMemberAction(formData: FormData) {
  const user = await requireUser();
  const email = field(formData, "email").trim();
  await attempt("/org/team", () => inviteMember(user.id, { email, role: field(formData, "role") }));
  go("/org/team", { done: `Invitation sent to ${email}.` });
}

export async function revokeInviteAction(formData: FormData) {
  const user = await requireUser();
  await attempt("/org/team", () => revokeInvite(user.id, field(formData, "inviteId")));
  go("/org/team", { done: "Invitation withdrawn." });
}

export async function changeRoleAction(formData: FormData) {
  const user = await requireUser();
  await attempt("/org/team", () => changeMemberRole(user.id, field(formData, "userId"), field(formData, "role")));
  go("/org/team", { done: "Role changed." });
}

export async function removeMemberAction(formData: FormData) {
  const user = await requireUser();
  const userId = field(formData, "userId");
  await attempt("/org/team", () => removeMember(user.id, userId));
  if (userId === user.id) go("/dashboard");
  go("/org/team", { done: "Removed. Cases they started now belong to you." });
}

export async function createOrgCaseAction(formData: FormData) {
  const user = await requireUser();
  const caseId = await attempt("/org/cases/new", () =>
    createOrgCase(user.id, {
      travelerName: field(formData, "travelerName"),
      travelerEmail: field(formData, "travelerEmail"),
      serviceCode: field(formData, "serviceCode"),
    }),
  );
  revalidatePath("/org", "layout");
  redirect(`/cases/${caseId}`);
}

export type ImportState =
  | null
  | {
      fileError?: string;
      created: { line: number; caseId: string; travelerName: string }[];
      problems: { line: number; problems: string[] }[];
    };

/** Bulk import. Returns a report instead of redirecting, so every row's result stays on screen. */
export async function importCasesAction(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const user = await requireUser();
  const file = formData.get("file");
  const pasted = field(formData, "csv");
  let text = pasted;
  if (file instanceof File && file.size > 0) {
    if (file.size > 512 * 1024) return { fileError: "The file is too large (max 512 KB).", created: [], problems: [] };
    text = await file.text();
  }
  if (!text.trim()) return { fileError: "Choose a CSV file, or paste the rows.", created: [], problems: [] };
  try {
    const result = await importOrgCases(user.id, text);
    revalidatePath("/org", "layout");
    return result;
  } catch (err) {
    if (err instanceof OrgError) return { fileError: err.message, created: [], problems: [] };
    throw err;
  }
}
