import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { requireStaff } from "@/lib/auth";
import {
  AUDIT_CATEGORIES,
  auditActionLabel,
  auditDetails,
  isAuditCategory,
  listAuditLogs,
  type AuditCategory,
} from "@/features/admin/audit";

function formatWhen(d: Date) {
  return d.toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" });
}

function Target({
  targetType,
  targetId,
  targetEmail,
  metadata,
}: {
  targetType: string;
  targetId: string | null;
  targetEmail: string | null;
  metadata: Record<string, unknown>;
}) {
  if (targetType === "case" && targetId) {
    return <Link href={`/admin/cases/${targetId}`} className="underline">Case {targetId.slice(0, 8)}</Link>;
  }
  if (targetType === "document" && typeof metadata.caseId === "string") {
    return (
      <Link href={`/admin/cases/${metadata.caseId}`} className="underline">
        Document on case {metadata.caseId.slice(0, 8)}
      </Link>
    );
  }
  if (targetType === "profile") return <span className="break-all">{targetEmail ?? "Deleted account"}</span>;
  if (targetType === "brand") return <span>Site settings</span>;
  if (targetType === "organization" && targetId) {
    return (
      <Link href={`/admin/organizations/${targetId}`} className="underline">
        {typeof metadata.name === "string" ? metadata.name : `Organisation ${targetId.slice(0, 8)}`}
      </Link>
    );
  }
  if (targetType === "blog_post" && typeof metadata.slug === "string" && typeof metadata.stream === "string") {
    return (
      <Link href={`/blog/${metadata.stream}/${metadata.slug}`} className="break-all underline">
        {typeof metadata.title === "string" && metadata.title ? metadata.title : metadata.slug}
      </Link>
    );
  }
  return <span>{targetType}</span>;
}

async function Log({ searchParams }: { searchParams: Promise<{ category?: string; before?: string }> }) {
  await connection();
  await requireStaff("audit.view");
  const params = await searchParams;
  const category: AuditCategory = isAuditCategory(params.category) ? params.category : "all";
  const before = params.before && !Number.isNaN(Date.parse(params.before)) ? new Date(params.before) : undefined;
  const { rows, nextBefore } = await listAuditLogs({ category, before });

  return (
    <div className="space-y-4">
      <nav aria-label="Audit categories" className="flex flex-wrap gap-2 text-sm">
        {(Object.keys(AUDIT_CATEGORIES) as AuditCategory[]).map((c) => (
          <Link
            key={c}
            href={`/admin/audit?category=${c}`}
            aria-current={c === category ? "page" : undefined}
            className={`rounded-md border px-3 py-1.5 ${
              c === category ? "border-[var(--color-primary)] font-medium" : "border-[var(--app-line-strong)]"
            }`}
          >
            {AUDIT_CATEGORIES[c].label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="app-card p-8 text-center text-sm text-[var(--color-muted-fg)]">Nothing recorded here yet.</p>
      ) : (
        <div className="app-card px-4 md:overflow-x-auto md:px-0">
          <table className="stack-table w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--app-line)] text-left">
                <th className="px-4 py-3 font-medium">When</th>
                <th className="px-4 py-3 font-medium">Who</th>
                <th className="px-4 py-3 font-medium">What</th>
                <th className="px-4 py-3 font-medium">On</th>
                <th className="px-4 py-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-[var(--app-line)] align-top last:border-0">
                  <td data-label="When" className="whitespace-nowrap px-4 py-3 text-[var(--color-muted-fg)]">{formatWhen(r.createdAt)}</td>
                  <td data-label="Who" className="break-all px-4 py-3">{r.actorEmail ?? "System"}</td>
                  <td data-label="What" className="px-4 py-3">{auditActionLabel(r.action)}</td>
                  <td data-label="On" className="px-4 py-3">
                    <Target targetType={r.targetType} targetId={r.targetId} targetEmail={r.targetEmail} metadata={r.metadata} />
                  </td>
                  <td data-label="Details" className="px-4 py-3 text-[var(--color-muted-fg)]">{auditDetails(r.action, r.metadata)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex gap-4 text-sm">
        {before && (
          <Link href={`/admin/audit?category=${category}`} className="underline">
            Newest
          </Link>
        )}
        {nextBefore && (
          <Link href={`/admin/audit?category=${category}&before=${encodeURIComponent(nextBefore.toISOString())}`} className="underline">
            Older entries
          </Link>
        )}
      </div>
    </div>
  );
}

export default function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; before?: string }>;
}) {
  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Who did what, and when: case decisions, documents opened, refunds, staff and data changes. Entries can't be edited or deleted here."
      />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <Log searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
