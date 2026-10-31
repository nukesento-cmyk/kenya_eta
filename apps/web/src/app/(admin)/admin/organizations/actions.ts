"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaffWithRole } from "@/lib/auth";
import { OrgAdminError, setOrganizationSuspended } from "@/features/admin/organizations";
import { markInvoicePaid, removeFromInvoice, saveVolumeTiers, setOrgBilling } from "@/features/org/billing";
import { OrgError } from "@/features/org/organizations";

export async function setSuspendedAction(formData: FormData) {
  const { user } = await requireStaffWithRole("organizations.manage");
  const id = String(formData.get("id") ?? "");
  const suspend = formData.get("suspend") === "1";
  const back = (q: string) => {
    revalidatePath(`/admin/organizations/${id}`);
    redirect(`/admin/organizations/${id}?${q}`);
  };
  try {
    await setOrganizationSuspended(user.id, id, suspend, String(formData.get("reason") ?? ""));
  } catch (err) {
    if (err instanceof OrgAdminError) back(`error=${encodeURIComponent(err.message)}`);
    throw err;
  }
  back(`done=${encodeURIComponent(suspend ? "Paused. Members can view their cases but can't start or pay for new ones." : "Restored.")}`);
}

const orgPage = (id: string, q: Record<string, string>) => {
  revalidatePath(`/admin/organizations/${id}`);
  redirect(`/admin/organizations/${id}?${new URLSearchParams(q)}#billing`);
};

/** Turn monthly invoicing on or off, with a credit limit (admins). */
export async function setBillingAction(formData: FormData) {
  const { user } = await requireStaffWithRole("organizations.manage");
  const id = String(formData.get("id") ?? "");
  try {
    await setOrgBilling(user.id, id, {
      invoiceBilling: formData.get("invoiceBilling") === "on",
      creditLimitMajor: String(formData.get("creditLimit") ?? ""),
      billingEmail: String(formData.get("billingEmail") ?? ""),
    });
  } catch (err) {
    if (err instanceof OrgError) orgPage(id, { error: err.message });
    throw err;
  }
  orgPage(id, { done: "Billing settings saved." });
}

/** Record a bank transfer (admins and finance). */
export async function markInvoicePaidAction(formData: FormData) {
  const { user } = await requireStaffWithRole("payments.refund");
  const id = String(formData.get("id") ?? "");
  try {
    await markInvoicePaid(user.id, String(formData.get("invoiceId") ?? ""), String(formData.get("note") ?? ""));
  } catch (err) {
    if (err instanceof OrgError) orgPage(id, { error: err.message });
    throw err;
  }
  orgPage(id, { done: "Invoice marked paid." });
}

/** Volume discount tiers, for every organisation (admins). */
export async function saveTiersAction(formData: FormData) {
  const { user } = await requireStaffWithRole("settings.manage");
  const mins = formData.getAll("minCases").map(String);
  const pcts = formData.getAll("percentOff").map(String);
  const tiers = mins
    .map((m, i) => ({ minCases: Number(m), percentOff: Number(pcts[i]) }))
    .filter((t, i) => mins[i].trim() !== "" || (pcts[i] ?? "").trim() !== "");
  const back = (q: Record<string, string>) => {
    revalidatePath("/admin/organizations");
    redirect(`/admin/organizations?${new URLSearchParams(q)}#tiers`);
  };
  try {
    await saveVolumeTiers(user.id, tiers);
  } catch (err) {
    if (err instanceof OrgError) back({ error: err.message });
    throw err;
  }
  back({ done: "Volume pricing saved. It applies to the next case each organisation pays for." });
}

/** Take a case off a still-open invoice: no charge for it (admins and finance). */
export async function removeFromInvoiceAction(formData: FormData) {
  const { user } = await requireStaffWithRole("payments.refund");
  const caseId = String(formData.get("caseId") ?? "");
  try {
    await removeFromInvoice(user.id, String(formData.get("orderId") ?? ""), String(formData.get("reason") ?? ""));
  } catch (err) {
    if (err instanceof OrgError) {
      revalidatePath(`/admin/cases/${caseId}`);
      redirect(`/admin/cases/${caseId}?error=${encodeURIComponent(err.message)}`);
    }
    throw err;
  }
  revalidatePath(`/admin/cases/${caseId}`);
  redirect(`/admin/cases/${caseId}`);
}
