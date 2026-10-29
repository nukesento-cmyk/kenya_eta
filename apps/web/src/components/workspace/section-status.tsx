import { AlertTriangle, Check, Circle } from "lucide-react";
import type { SectionStatus as Status } from "@/lib/workflow/state";

export const SECTION_STATUS_LABEL: Record<Status, string> = {
  complete: "complete",
  pending: "to do",
  error: "needs attention",
};

/**
 * Small status mark for a workflow section. It's decorative: put the status
 * text after the section name (SectionStatusText) so it's read as
 * "Passport, complete" rather than "complete, Passport".
 */
export function SectionStatus({ status, active = false }: { status: Status; active?: boolean }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center" title={SECTION_STATUS_LABEL[status]}>
      {status === "complete" ? (
        <span className="grid size-5 place-items-center rounded-full bg-[var(--app-green-tint)] text-[var(--app-green-ink)] transition-colors duration-300">
          <Check aria-hidden="true" className="size-3" strokeWidth={3} />
        </span>
      ) : status === "error" ? (
        <span className="grid size-5 place-items-center rounded-full bg-amber-50 text-amber-700">
          <AlertTriangle aria-hidden="true" className="size-3" strokeWidth={2.5} />
        </span>
      ) : (
        <Circle
          aria-hidden="true"
          className={`size-5 transition-colors ${active ? "text-[var(--color-primary)]" : "text-[var(--app-line-strong)]"}`}
          strokeWidth={1.5}
        />
      )}
    </span>
  );
}

/** Screen-reader text for a section's status, placed after its name. */
export function SectionStatusText({ status }: { status: Status }) {
  return <span className="sr-only"> ({SECTION_STATUS_LABEL[status]})</span>;
}
