"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ApprovalLoader } from "@/components/approval-loader";
import { importCasesAction, type ImportState } from "../../actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importCasesAction, null);
  return (
    <div className="space-y-6">
      <form action={action} className="app-card space-y-4 p-6">
        <div>
          <label htmlFor="import-file" className="text-sm font-medium">
            CSV file
          </label>
          <input id="import-file" name="file" type="file" accept=".csv,text/csv" className="mt-1.5 block w-full text-sm" />
        </div>
        <div>
          <label htmlFor="import-csv" className="text-sm font-medium">
            Or paste the rows
          </label>
          <textarea id="import-csv" name="csv" rows={6} className="app-input mt-1.5 py-2.5 font-mono text-xs" placeholder="traveler_name,traveler_email,service" />
        </div>
        <button className="btn-primary" disabled={pending}>
          {pending ? "Importing…" : "Import"}
        </button>
      </form>

      {pending && <ApprovalLoader label="Checking every row…" className="py-4" />}

      {state && !pending && (
        <div aria-live="polite" className="space-y-4">
          {state.fileError && (
            <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              {state.fileError} Nothing was imported.
            </p>
          )}
          {!state.fileError && (
            <p role="status" className="rounded-lg bg-[var(--app-green-tint)] p-3 text-sm text-[var(--app-green-ink)]">
              {state.created.length} case{state.created.length === 1 ? "" : "s"} created
              {state.problems.length > 0 && `, ${state.problems.length} row${state.problems.length === 1 ? "" : "s"} to fix`}.
            </p>
          )}
          {state.problems.length > 0 && (
            <div className="app-card p-5 text-sm">
              <p className="font-medium">Rows not imported</p>
              <ul className="mt-3 space-y-3">
                {state.problems.map((p) => (
                  <li key={p.line}>
                    <span className="font-medium">Line {p.line}</span>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-amber-900">
                      {p.problems.map((x) => (
                        <li key={x} className="break-words">
                          {x}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {state.created.length > 0 && (
            <div className="app-card p-5 text-sm">
              <p className="font-medium">Created</p>
              <ul className="mt-3 space-y-1">
                {state.created.map((c) => (
                  <li key={c.caseId}>
                    Line {c.line}:{" "}
                    <Link href={`/cases/${c.caseId}`} className="text-[var(--color-primary)] underline">
                      {c.travelerName}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
