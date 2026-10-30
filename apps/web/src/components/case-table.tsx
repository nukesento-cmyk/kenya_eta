import Link from "next/link";
import { StatusBadge } from "./status-badge";

export interface CaseRow {
  id: string;
  status: string;
  createdAt: Date | string;
  updatedAt?: Date | string;
  serviceName?: string | null;
  travelerEmail?: string | null;
  assigneeEmail?: string | null;
}

export function CaseTable({
  rows,
  hrefBase = "/cases",
  staffView = false,
}: {
  rows: CaseRow[];
  /** "/cases" for travelers, "/admin/cases" for staff. */
  hrefBase?: string;
  /** Adds traveler, assignee and last-updated columns. */
  staffView?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-[var(--color-muted-fg)] border border-dashed border-[var(--color-muted)] rounded-lg">
        No cases yet.
      </div>
    );
  }
  return (
    <table className="stack-table w-full text-sm">
      <thead>
        <tr className="text-left border-b border-[var(--color-muted)]">
          <th className="py-2">Case</th>
          {staffView && <th className="py-2">Traveler</th>}
          <th className="py-2">Service</th>
          <th className="py-2">Status</th>
          {staffView && <th className="py-2">Assigned</th>}
          <th className="py-2">{staffView ? "Last update" : "Created"}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-b border-[var(--color-muted)] last:border-0">
            <td data-label="Case" className="py-3">
              <Link
                href={`${hrefBase}/${r.id}`}
                className="text-[var(--color-primary)] underline"
              >
                {r.id.slice(0, 8)}
              </Link>
            </td>
            {staffView && <td data-label="Traveler" className="break-all py-3">{r.travelerEmail ?? "—"}</td>}
            <td data-label="Service" className="py-3">{r.serviceName ?? "—"}</td>
            <td data-label="Status" className="py-3">
              <StatusBadge status={r.status} />
            </td>
            {staffView && (
              <td data-label="Assigned" className="break-all py-3 text-[var(--color-muted-fg)]">
                {r.assigneeEmail ?? "Unassigned"}
              </td>
            )}
            <td data-label={staffView ? "Last update" : "Created"} className="py-3 text-[var(--color-muted-fg)]">
              {new Date(
                staffView && r.updatedAt ? r.updatedAt : r.createdAt,
              ).toLocaleDateString()}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
