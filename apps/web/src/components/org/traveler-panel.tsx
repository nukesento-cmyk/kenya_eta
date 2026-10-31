import { Building, FileUp, MailCheck } from "lucide-react";
import { formatWhen } from "@/lib/format-when";
import { consentCovers } from "@/lib/org/consent";
import type { CaseTraveler } from "@/features/org/cases";

/**
 * On an organisation's case: who it's for, and where the traveler's
 * confirmation stands, with the button to ask them.
 */
export function TravelerPanel({
  caseId,
  traveler,
  answers,
  status,
  answersComplete,
  action,
  uploadAction,
  members,
  assigneeUserId,
  assignAction,
}: {
  caseId: string;
  traveler: CaseTraveler;
  answers: Record<string, unknown>;
  status: string;
  answersComplete: boolean;
  action: (formData: FormData) => Promise<void>;
  uploadAction: (formData: FormData) => Promise<void>;
  /** The organisation's members, to choose who looks after the case. */
  members: { userId: string; label: string }[];
  assigneeUserId: string | null;
  assignAction: (formData: FormData) => Promise<void>;
}) {
  const covered = consentCovers(traveler, answers);
  const draft = status === "draft";
  const changed = traveler.consentStatus === "confirmed" && !covered;
  const canAsk = draft && !covered && !traveler.organizationSuspended;
  // Documents can come from the traveler while the case is prepared or being corrected.
  const canRequestUploads = (draft || status === "awaiting_customer") && !traveler.organizationSuspended;

  let state: string;
  if (covered) state = `Confirmed ${traveler.consentRespondedAt ? formatWhen(traveler.consentRespondedAt) : ""}`.trim();
  else if (changed) state = "The details changed after they confirmed. Ask them to confirm again.";
  else if (traveler.consentStatus === "pending")
    state = `Link sent ${traveler.consentRequestedAt ? formatWhen(traveler.consentRequestedAt) : ""}. Waiting for them to confirm.`;
  else if (traveler.consentStatus === "declined") state = "They said something isn't right.";
  else state = "Not asked yet. When every section is complete, ask them to check and confirm.";

  return (
    <section aria-labelledby="traveler-title" className="space-y-3 rounded-xl border border-[var(--app-line)] p-5">
      <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-[var(--color-muted-fg)]">
        <Building aria-hidden="true" className="size-3.5" /> {traveler.organizationName}
      </p>
      <div>
        <h2 id="traveler-title" className="font-semibold">
          For {traveler.fullName}
        </h2>
        <p className="break-all text-[var(--color-muted-fg)]">{traveler.email}</p>
      </div>
      <form action={assignAction} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <input type="hidden" name="caseId" value={caseId} />
        <div className="sm:flex-1">
          <label htmlFor="org-assignee" className="text-xs text-[var(--color-muted-fg)]">
            Looked after by (gets this case&apos;s emails)
          </label>
          <select id="org-assignee" name="assignee" defaultValue={assigneeUserId ?? ""} className="app-input mt-1 sm:!min-h-9">
            <option value="">Whoever started it</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <button className="btn-secondary sm:!min-h-9">Assign</button>
      </form>
      <p className={covered ? "text-[var(--app-green-ink)]" : traveler.consentStatus === "declined" || changed ? "text-amber-800" : ""}>
        <MailCheck aria-hidden="true" className="mr-1.5 inline size-4 align-[-3px]" />
        {state}
      </p>
      {traveler.consentStatus === "declined" && traveler.consentDeclineReason && (
        <blockquote className="whitespace-pre-wrap rounded-lg bg-amber-50 p-3 text-amber-900 [overflow-wrap:anywhere]">
          {traveler.consentDeclineReason}
        </blockquote>
      )}
      {canAsk &&
        (answersComplete ? (
          <form action={action}>
            <input type="hidden" name="caseId" value={caseId} />
            <button className="btn-primary">
              {traveler.consentStatus === "not_requested" ? "Ask them to confirm" : "Send the link again"}
            </button>
          </form>
        ) : (
          <p className="text-xs text-[var(--color-muted-fg)]">Complete every section first; they confirm the full application.</p>
        ))}
      {canRequestUploads && (
        <div className="space-y-2 border-t border-[var(--app-line)] pt-3">
          <p className="flex items-start gap-1.5">
            <FileUp aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              {traveler.uploadRequestedAt
                ? `Upload link sent ${formatWhen(traveler.uploadRequestedAt)}. Their files appear in Supporting documents as they upload.`
                : "They can upload their own passport page, photo and bookings instead of sending them to you."}
            </span>
          </p>
          <form action={uploadAction}>
            <input type="hidden" name="caseId" value={caseId} />
            <button className="btn-secondary">
              {traveler.uploadRequestedAt ? "Send the upload link again" : "Ask them to upload documents"}
            </button>
          </form>
        </div>
      )}
      <p className="text-xs text-[var(--color-muted-fg)]">
        They get an email link to check these details and confirm. You can pay once they have; if you change anything
        afterwards, they&apos;re asked again.
      </p>
    </section>
  );
}
