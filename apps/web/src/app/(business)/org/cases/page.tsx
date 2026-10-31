import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, FilePlus, FileUp } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ORG_STAGES, type OrgStage } from "@/lib/org/stages";
import { getMembership } from "@/features/org/organizations";
import { listOrgCases, stageCounts } from "@/features/org/cases";
import { OrgFrame } from "@/components/org/org-frame";
import { OrgCaseList } from "@/components/org/org-case-list";
import { PageLoader } from "@/components/approval-loader";

type Params = { stage?: string; view?: string; q?: string; error?: string; done?: string };

async function Cases({ searchParams }: { searchParams: Promise<Params> }) {
  await connection();
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const membership = await getMembership(user.id);
  if (!membership) redirect("/org");

  const all = await listOrgCases(membership.organizationId);
  const counts = stageCounts(all);
  const stage = params.stage && Object.hasOwn(ORG_STAGES, params.stage) ? (params.stage as OrgStage) : null;
  const action = params.view === "action" || params.stage === "action";
  const mine = params.view === "mine" || params.stage === "mine";
  const q = (params.q ?? "").trim().toLowerCase().slice(0, 100);
  const rows = all.filter(
    (r) =>
      (!stage || r.stage === stage) &&
      (!action || ORG_STAGES[r.stage].needsAction) &&
      (!mine || r.assignedToId === user.id) &&
      (!q || r.travelerName.toLowerCase().includes(q) || r.travelerEmail.includes(q)),
  );
  const filterValue = action ? "action" : mine ? "mine" : stage ?? "";

  return (
    <OrgFrame membership={membership} params={params}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div>
            <label htmlFor="filter-stage" className="text-sm font-medium">
              Show
            </label>
            <select id="filter-stage" name="stage" defaultValue={filterValue} className="app-input mt-1.5 sm:w-64">
              <option value="">All cases ({all.length})</option>
              <option value="action">Needs your action</option>
              <option value="mine">Assigned to me ({all.filter((r) => r.assignedToId === user.id).length})</option>
              {(Object.keys(ORG_STAGES) as OrgStage[]).map((s) => (
                <option key={s} value={s}>
                  {ORG_STAGES[s].label} ({counts[s]})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-q" className="text-sm font-medium">
              Traveler
            </label>
            <input id="filter-q" name="q" defaultValue={params.q ?? ""} placeholder="Name or email" className="app-input mt-1.5 sm:w-56" />
          </div>
          <button className="btn-secondary">Filter</button>
        </form>
        {(!membership.suspended || membership.role === "owner") && (
          <div className="flex flex-col gap-3 sm:flex-row">
            {membership.role === "owner" && all.length > 0 && (
              <a href="/org/export" className="btn-secondary">
                <Download aria-hidden="true" className="size-4" /> Export CSV
              </a>
            )}
            {!membership.suspended && (
              <>
            <Link href="/org/cases/new" className="btn-primary">
              <FilePlus aria-hidden="true" className="size-4" /> New case
            </Link>
            <Link href="/org/cases/import" className="btn-secondary">
              <FileUp aria-hidden="true" className="size-4" /> Import CSV
            </Link>
              </>
            )}
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="app-card p-6 text-sm text-[var(--color-muted-fg)]">
          {all.length === 0 ? "No cases yet." : "No cases match. Change the filter to see more."}
        </p>
      ) : (
        <OrgCaseList rows={rows} showHelp={action} />
      )}
    </OrgFrame>
  );
}

export default function OrgCasesPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={<PageLoader label="Loading your organisation…" />}>
      <Cases searchParams={searchParams} />
    </Suspense>
  );
}
