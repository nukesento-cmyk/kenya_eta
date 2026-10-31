import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { requireStaffWithRole } from "@/lib/auth";
import { roleHas } from "@/lib/permissions";
import { formatWhen } from "@/lib/format-when";
import { ORG_KINDS, ORG_STAGES } from "@/lib/org/stages";
import { getOrganizationForStaff } from "@/features/admin/organizations";
import { listMembers, listPendingInvites } from "@/features/org/organizations";
import { listOrgCases, listOrgOrders, stageCounts } from "@/features/org/cases";
import { StageBadge } from "@/components/org/org-case-list";
import { markInvoicePaidAction, setBillingAction, setSuspendedAction } from "../actions";
import { getOrgBillingSettings, listIssuedInvoices, owedAndOverdue } from "@/features/org/billing";

type Params = { error?: string; done?: string };

async function Detail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Params> }) {
  await connection();
  const { role } = await requireStaffWithRole("organizations.view");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const org = await getOrganizationForStaff(id);
  if (!org) notFound();
  const [members, invites, rows, payments, billing, issued, owed] = await Promise.all([
    listMembers(org.id),
    listPendingInvites(org.id),
    listOrgCases(org.id),
    listOrgOrders(org.id),
    getOrgBillingSettings(org.id),
    listIssuedInvoices(org.id),
    owedAndOverdue(org.id),
  ]);
  const canRecordPayments = roleHas(role, "payments.refund");
  const money = (minor: number, currency: string) => new Intl.NumberFormat("en-KE", { style: "currency", currency }).format(minor / 100);
  const counts = stageCounts(rows);
  const canManage = roleHas(role, "organizations.manage");
  const paidTotals = new Map<string, number>();
  for (const p of payments) if (p.status === "paid") paidTotals.set(p.currency, (paidTotals.get(p.currency) ?? 0) + p.amountMinor);

  return (
    <div className="space-y-8">
      <PageHeader
        title={org.name}
        description={`${(org.kind && ORG_KINDS[org.kind]) ?? "Organisation"} · created ${formatWhen(org.createdAt)} by ${org.createdBy ?? "a deleted account"}`}
        action={
          org.suspendedAt ? (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-800">Paused since {formatWhen(org.suspendedAt)}</span>
          ) : undefined
        }
      />
      {sp.error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {sp.error}
        </p>
      )}
      {sp.done && (
        <p role="status" className="rounded-lg bg-[var(--app-green-tint)] p-3 text-sm text-[var(--app-green-ink)]">
          {sp.done}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Members", members.length],
          ["Cases", rows.length],
          ["With our team", counts.with_our_team],
          ["Paid", payments.filter((p) => p.status === "paid").length],
        ].map(([label, value]) => (
          <div key={label} className="app-card p-4">
            <p className="text-sm text-[var(--color-muted-fg)]">{label}</p>
            <p className="mt-1 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      {paidTotals.size > 0 && (
        <p className="text-sm text-[var(--color-muted-fg)]">
          Paid so far:{" "}
          {[...paidTotals].map(([c, m]) => new Intl.NumberFormat("en-KE", { style: "currency", currency: c }).format(m / 100)).join(" · ")}
        </p>
      )}

      <section aria-labelledby="members-title" className="space-y-3">
        <h2 id="members-title" className="font-semibold">
          Members
        </h2>
        <ul className="app-card divide-y divide-[var(--app-line)] text-sm">
          {members.map((m) => (
            <li key={m.userId} className="flex flex-col gap-1 p-4 sm:flex-row sm:justify-between">
              <span className="break-all">
                {m.fullName ? `${m.fullName} · ` : ""}
                {m.email}
              </span>
              <span className="text-[var(--color-muted-fg)]">
                {m.role === "owner" ? "Owner" : "Member"} · joined {formatWhen(m.joinedAt)}
              </span>
            </li>
          ))}
          {invites.map((i) => (
            <li key={i.id} className="flex flex-col gap-1 p-4 text-[var(--color-muted-fg)] sm:flex-row sm:justify-between">
              <span className="break-all">{i.email}</span>
              <span>Invited · {i.role === "owner" ? "Owner" : "Member"}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="cases-title" className="space-y-3">
        <h2 id="cases-title" className="font-semibold">
          Cases ({rows.length})
        </h2>
        {rows.length === 0 ? (
          <p className="app-card p-6 text-sm text-[var(--color-muted-fg)]">No cases yet.</p>
        ) : (
          <div className="app-card px-4 md:px-0">
            <table className="stack-table w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--app-line)] text-left">
                  <th className="px-4 py-3 font-medium">Case</th>
                  <th className="px-4 py-3 font-medium">Traveler</th>
                  <th className="px-4 py-3 font-medium">Stage</th>
                  <th className="px-4 py-3 font-medium">Last activity</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 200).map((r) => (
                  <tr key={r.id} className="border-b border-[var(--app-line)] align-top last:border-0">
                    <td data-label="Case" className="px-4 py-3">
                      <Link href={`/admin/cases/${r.id}`} className="text-[var(--color-primary)] underline">
                        {r.id.slice(0, 8)}
                      </Link>
                    </td>
                    <td data-label="Traveler" className="px-4 py-3">
                      {r.travelerName}
                    </td>
                    <td data-label="Stage" className="px-4 py-3">
                      <StageBadge stage={r.stage} />
                    </td>
                    <td data-label="Last activity" className="whitespace-nowrap px-4 py-3 text-[var(--color-muted-fg)]">
                      {formatWhen(r.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-[var(--color-muted-fg)]">
          Stages: {Object.values(ORG_STAGES).map((s) => s.label).join(", ")}. Traveler emails are shown on each case.
        </p>
      </section>

      <section id="billing" aria-labelledby="billing-title" className="scroll-mt-24 space-y-4">
        <h2 id="billing-title" className="font-semibold">
          Billing
        </h2>
        <p className="text-sm text-[var(--color-muted-fg)]">
          {billing?.invoiceBilling
            ? `Monthly invoice, credit limit ${billing.creditLimitMinor ? money(billing.creditLimitMinor, "KES") : "not set"}. Owed now: ${money(owed.owedMinor, "KES")}${owed.overdue ? " (an invoice is overdue)" : ""}.`
            : "Pays per case."}
        </p>
        {canManage && billing && (
          <form action={setBillingAction} className="app-card max-w-2xl space-y-4 p-6">
            <input type="hidden" name="id" value={org.id} />
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="invoiceBilling" defaultChecked={billing.invoiceBilling} className="mt-0.5 size-4" />
              <span>
                <span className="font-medium">Monthly invoicing.</span> Members can add confirmed cases to a monthly invoice
                (issued on the 1st, due in 14 days) instead of paying each one, up to the credit limit. Stops automatically while
                an invoice is overdue.
              </span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="credit-limit" className="text-sm font-medium">
                  Credit limit (KES)
                </label>
                <input
                  id="credit-limit"
                  name="creditLimit"
                  inputMode="decimal"
                  defaultValue={billing.creditLimitMinor ? String(billing.creditLimitMinor / 100) : ""}
                  placeholder="e.g. 100000"
                  className="app-input mt-1.5"
                />
              </div>
              <div>
                <label htmlFor="billing-email" className="text-sm font-medium">
                  Billing email (optional)
                </label>
                <input id="billing-email" name="billingEmail" type="email" defaultValue={billing.billingEmail ?? ""} placeholder="Default: the owners" className="app-input mt-1.5" />
              </div>
            </div>
            <button className="btn-primary">Save billing</button>
          </form>
        )}
        {issued.length > 0 && (
          <ul className="app-card max-w-2xl divide-y divide-[var(--app-line)] text-sm">
            {issued.map((i) => (
              <li key={i.id} className="space-y-3 p-4">
                <p>
                  <span className="font-mono">{i.number}</span> · {money(i.totalMinor ?? 0, i.currency)} · due{" "}
                  {i.dueAt ? formatWhen(i.dueAt) : "—"}
                  {i.dueAt && i.dueAt.getTime() < Date.now() && <span className="font-medium text-amber-800"> · overdue</span>}
                </p>
                {canRecordPayments && (
                  <form action={markInvoicePaidAction} className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <input type="hidden" name="id" value={org.id} />
                    <input type="hidden" name="invoiceId" value={i.id} />
                    <div className="sm:flex-1">
                      <label htmlFor={`note-${i.id}`} className="text-xs text-[var(--color-muted-fg)]">
                        Bank transfer reference
                      </label>
                      <input id={`note-${i.id}`} name="note" required minLength={3} maxLength={500} className="app-input mt-1" />
                    </div>
                    <button className="btn-secondary">Mark paid</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {canManage && (
        <section aria-labelledby="pause-title" className="app-card max-w-2xl space-y-3 p-6">
          <h2 id="pause-title" className="font-semibold">
            {org.suspendedAt ? "Restore this organisation" : "Pause this organisation"}
          </h2>
          <p className="text-sm text-[var(--color-muted-fg)]">
            {org.suspendedAt
              ? "Members can start, import and pay for cases again."
              : "Members keep access to their cases, but can't start, import or pay for cases, ask travelers to confirm, or invite people. Paid cases carry on as normal. Use it for suspected misuse or unpaid disputes."}
          </p>
          <form action={setSuspendedAction} className="space-y-3">
            <input type="hidden" name="id" value={org.id} />
            <input type="hidden" name="suspend" value={org.suspendedAt ? "0" : "1"} />
            {!org.suspendedAt && (
              <div>
                <label htmlFor="pause-reason" className="text-sm font-medium">
                  Reason (for the audit log)
                </label>
                <textarea id="pause-reason" name="reason" required minLength={3} maxLength={1000} rows={2} className="app-input mt-1.5 py-2.5" />
              </div>
            )}
            <button className={org.suspendedAt ? "btn-primary" : "btn-secondary !border-red-300 !text-red-700"}>
              {org.suspendedAt ? "Restore" : "Pause organisation"}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

export default function AdminOrganizationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
      <Detail params={params} searchParams={searchParams} />
    </Suspense>
  );
}
