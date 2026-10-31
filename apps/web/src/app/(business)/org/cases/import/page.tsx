import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { COLUMN_HELP, IMPORT_COLUMNS, importTemplate, MAX_IMPORT_ROWS } from "@/lib/org/import";
import { getMembership } from "@/features/org/organizations";
import { OrgFrame } from "@/components/org/org-frame";
import { ImportForm } from "./import-form";
import { PageLoader } from "@/components/approval-loader";

async function Import() {
  await connection();
  const user = await requireUser();
  const membership = await getMembership(user.id);
  if (!membership) redirect("/org");
  const template = `data:text/csv;charset=utf-8,${encodeURIComponent(importTemplate())}`;

  return (
    <OrgFrame membership={membership}>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="import-title" className="space-y-4">
          <div>
            <h2 id="import-title" className="font-semibold">
              Import travelers
            </h2>
            <p className="mt-1 text-sm leading-6 text-[var(--color-muted-fg)]">
              One row per traveler, up to {MAX_IMPORT_ROWS} per file. Every row is checked: good rows become draft cases,
              and anything wrong is listed by line so you can fix it and import just those rows again.
            </p>
          </div>
          {membership.suspended ? null : <ImportForm />}
        </section>
        <aside className="app-card space-y-3 p-5 text-sm">
          <p className="font-medium">Columns</p>
          <a href={template} download="etahelp-travelers.csv" className="btn-secondary w-full">
            Download the template
          </a>
          <dl className="space-y-2">
            {IMPORT_COLUMNS.map((c) => (
              <div key={c}>
                <dt className="font-mono text-xs">{c}</dt>
                <dd className="text-xs text-[var(--color-muted-fg)]">{COLUMN_HELP[c]}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-[var(--color-muted-fg)]">
            Only the first three are required. The rest pre-fill the questionnaire; you complete it on each case.
          </p>
        </aside>
      </div>
    </OrgFrame>
  );
}

export default function ImportPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading your organisation…" />}>
      <Import />
    </Suspense>
  );
}
