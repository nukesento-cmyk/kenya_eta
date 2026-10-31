import Link from "next/link";
import { ORG_STAGES } from "@/lib/org/stages";
import type { OrgCaseRow } from "@/features/org/cases";

const NEEDS = "bg-amber-50 text-amber-800";
const CALM = "bg-[var(--app-navy-tint)] text-[var(--color-primary)]";
const DONE = "bg-[var(--app-green-tint)] text-[var(--app-green-ink)]";

export function StageBadge({ stage }: { stage: OrgCaseRow["stage"] }) {
  const s = ORG_STAGES[stage];
  const cls = stage === "done" ? DONE : s.needsAction ? NEEDS : CALM;
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{s.label}</span>;
}

/** An organisation's cases: traveler, stage, service, who started it, last activity. */
export function OrgCaseList({ rows, showHelp = false }: { rows: OrgCaseRow[]; showHelp?: boolean }) {
  return (
    <div className="app-card px-4 md:px-0">
      <table className="stack-table w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-[var(--app-line)] text-left">
            <th className="px-4 py-3 font-medium">Traveler</th>
            <th className="px-4 py-3 font-medium">Stage</th>
            <th className="px-4 py-3 font-medium">Service</th>
            <th className="px-4 py-3 font-medium">Assigned to</th>
            <th className="px-4 py-3 font-medium">Last activity</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-[var(--app-line)] align-top last:border-0">
              <td data-label="Traveler" className="px-4 py-3">
                <Link href={`/cases/${r.id}`} className="font-medium text-[var(--color-primary)] underline">
                  {r.travelerName}
                </Link>
                <span className="block break-all text-xs text-[var(--color-muted-fg)]">{r.travelerEmail}</span>
              </td>
              <td data-label="Stage" className="px-4 py-3">
                <StageBadge stage={r.stage} />
                {showHelp && ORG_STAGES[r.stage].help && (
                  <span className="mt-1 block text-xs text-[var(--color-muted-fg)]">{ORG_STAGES[r.stage].help}</span>
                )}
              </td>
              <td data-label="Service" className="px-4 py-3">
                {r.serviceName ?? "—"}
              </td>
              <td data-label="Assigned to" className="break-all px-4 py-3 text-[var(--color-muted-fg)]">
                {r.assignedTo ?? "—"}
              </td>
              <td data-label="Last activity" className="whitespace-nowrap px-4 py-3 text-[var(--color-muted-fg)]">
                {r.updatedAt.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
