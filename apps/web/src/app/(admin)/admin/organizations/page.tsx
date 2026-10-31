import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { requireStaffWithRole } from "@/lib/auth";
import { formatWhen } from "@/lib/format-when";
import { ORG_KINDS } from "@/lib/org/stages";
import { listOrganizationsForStaff } from "@/features/admin/organizations";
import { roleHas } from "@/lib/permissions";
import { getVolumeTiers } from "@/features/org/billing";
import { saveTiersAction } from "./actions";

async function List({ searchParams }: { searchParams: Promise<{ q?: string; error?: string; done?: string }> }) {
  await connection();
  const { role } = await requireStaffWithRole("organizations.view");
  const { q, error, done } = await searchParams;
  const [rows, tiers] = await Promise.all([listOrganizationsForStaff(q ?? ""), getVolumeTiers()]);
  const canEditTiers = roleHas(role, "settings.manage");
  // Room for up to 6 tiers: the current ones, then blanks.
  const slots = [...tiers, ...Array.from({ length: Math.max(0, 6 - tiers.length) }, () => null)].slice(0, 6);
  return (
    <div className="space-y-8">
      {error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="rounded-lg bg-[var(--app-green-tint)] p-3 text-sm text-[var(--app-green-ink)]">
          {done}
        </p>
      )}
      <section id="tiers" aria-labelledby="tiers-title" className="app-card max-w-2xl scroll-mt-24 space-y-4 p-6">
        <div>
          <h2 id="tiers-title" className="font-semibold">
            Volume pricing
          </h2>
          <p className="mt-1 text-sm text-[var(--color-muted-fg)]">
            Automatic discounts for every organisation, by how many cases it pays for (or invoices) in a calendar month,
            Kenya time. The n-th case gets the discount of the highest tier it reaches.
          </p>
        </div>
        {canEditTiers ? (
          <form action={saveTiersAction} className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-xs text-[var(--color-muted-fg)]">
              <span>From case number</span>
              <span>Discount (%)</span>
            </div>
            {slots.map((t, i) => (
              <div key={i} className="grid grid-cols-2 gap-3">
                <input name="minCases" inputMode="numeric" defaultValue={t?.minCases ?? ""} aria-label={`Tier ${i + 1}: from case number`} className="app-input" />
                <input name="percentOff" inputMode="numeric" defaultValue={t?.percentOff ?? ""} aria-label={`Tier ${i + 1}: discount percent`} className="app-input" />
              </div>
            ))}
            <p className="text-xs text-[var(--color-muted-fg)]">Leave a row empty to remove it. Discounts up to 50%.</p>
            <button className="btn-primary">Save volume pricing</button>
          </form>
        ) : (
          <ul className="text-sm">
            {tiers.map((t) => (
              <li key={t.minCases}>
                From case {t.minCases}: {t.percentOff}% off
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="space-y-4">
      <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div>
          <label htmlFor="org-q" className="text-sm font-medium">
            Search
          </label>
          <input id="org-q" name="q" defaultValue={q ?? ""} placeholder="Name or creator's email" className="app-input mt-1.5 sm:w-72" />
        </div>
        <button className="btn-secondary">Search</button>
      </form>
      {rows.length === 0 ? (
        <p className="app-card p-6 text-sm text-[var(--color-muted-fg)]">{q ? "No organisations match." : "No organisations yet."}</p>
      ) : (
        <div className="app-card px-4 md:px-0">
          <table className="stack-table w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--app-line)] text-left">
                <th className="px-4 py-3 font-medium">Organisation</th>
                <th className="px-4 py-3 font-medium">Members</th>
                <th className="px-4 py-3 font-medium">Cases</th>
                <th className="px-4 py-3 font-medium">Paid</th>
                <th className="px-4 py-3 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className="border-b border-[var(--app-line)] align-top last:border-0">
                  <td data-label="Organisation" className="px-4 py-3">
                    <Link href={`/admin/organizations/${o.id}`} className="font-medium text-[var(--color-primary)] underline">
                      {o.name}
                    </Link>
                    {o.suspendedAt && (
                      <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Paused</span>
                    )}
                    <span className="block text-xs text-[var(--color-muted-fg)]">
                      {(o.kind && ORG_KINDS[o.kind]) ?? "—"} · {o.createdBy ?? "creator deleted"}
                    </span>
                  </td>
                  <td data-label="Members" className="px-4 py-3">
                    {o.members}
                  </td>
                  <td data-label="Cases" className="px-4 py-3">
                    {o.cases}
                  </td>
                  <td data-label="Paid" className="px-4 py-3">
                    {o.paid}
                  </td>
                  <td data-label="Created" className="whitespace-nowrap px-4 py-3 text-[var(--color-muted-fg)]">
                    {formatWhen(o.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </div>
  );
}

export default function AdminOrganizationsPage({ searchParams }: { searchParams: Promise<{ q?: string; error?: string; done?: string }> }) {
  return (
    <div>
      <PageHeader title="Organisations" description="eTAhelp Business customers: who they are, their team and their cases." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
