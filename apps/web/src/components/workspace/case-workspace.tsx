"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Menu, X } from "lucide-react";
import {
  validateAnswers,
  type RequirementDefinition,
  type RequirementQuestion,
  type ValidationIssue,
} from "@etahelp/validation";
import { OVERVIEW_ID, REVIEW_ID, workflowFor } from "@/lib/workflow/config";
import { computeWorkflow, type SectionState } from "@/lib/workflow/state";
import { CaseSidebar } from "./case-sidebar";
import { WorkflowSection } from "./workflow-section";
import { DynamicFormRenderer } from "./dynamic-form-renderer";
import type { KnownDocument } from "./document-upload-panel";
import { sideNavPanelClass } from "../side-nav";

type Answers = Record<string, unknown>;
type SaveResult = { valid: boolean; issues: unknown[] };

export interface WorkspacePayment {
  /** e.g. "KES 2,500.00" */
  amount: string;
  canPay: boolean;
  paid: boolean;
  checkoutHref: string;
  receiptHref: string;
  /** Why payment isn't possible yet, beyond missing answers (e.g. waiting for the traveler). */
  note?: string | null;
}

interface Props {
  caseId: string;
  caseTitle: string;
  serviceCode: string | null;
  statusLabel: string;
  statusBadge: React.ReactNode;
  definition: RequirementDefinition;
  initialAnswers: Answers;
  initialStep: string;
  documents: Record<string, KnownDocument>;
  /** draft: filling in; correction: fixing after a request; locked: read-only. */
  mode: "draft" | "correction" | "locked";
  /** Server-rendered overview: status, next steps, messages, timeline. */
  overview: React.ReactNode;
  payment: WorkspacePayment | null;
  /** Where the sidebar's "back" link goes (default: My Cases). */
  backLink?: { href: string; label: string };
  saveAction: (caseId: string, answers: Answers) => Promise<SaveResult>;
  submitAction: (caseId: string, answers: Answers) => Promise<void | SaveResult>;
}

function toIssues(list: unknown[]): ValidationIssue[] {
  return list.filter(
    (i): i is ValidationIssue => typeof i === "object" && !!i && "field" in i && "message" in i,
  );
}

/**
 * The case workflow: a sidebar of sections and one section at a time.
 * Answers live here while the traveler moves between sections, and are
 * saved whenever they leave one, so nothing is lost.
 */
export function CaseWorkspace(props: Props) {
  const { caseId, definition, mode } = props;
  const config = workflowFor(props.serviceCode);
  const editable = mode !== "locked";

  const [answers, setAnswers] = useState<Answers>(props.initialAnswers);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [documents, setDocuments] = useState(props.documents);
  const [current, setCurrent] = useState(props.initialStep);
  const [attempted, setAttempted] = useState<Set<string>>(new Set());
  const [menuOpen, setMenuOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const dirty = useRef(false);
  // The section on screen right now, readable from async callbacks.
  const currentRef = useRef(current);
  currentRef.current = current;
  const mainRef = useRef<HTMLDivElement>(null);

  // Live validation: section status always reflects the current answers.
  useEffect(() => {
    let cancelled = false;
    validateAnswers(definition, answers).then((r) => {
      if (!cancelled) setIssues(r.issues);
    });
    return () => {
      cancelled = true;
    };
  }, [definition, answers]);

  const workflow = useMemo(
    () => computeWorkflow(config, definition, answers, issues),
    [config, definition, answers, issues],
  );
  const order = [OVERVIEW_ID, ...workflow.steps.map((s) => s.id), REVIEW_ID];
  const index = Math.max(0, order.indexOf(current));
  const step: SectionState | undefined =
    current === REVIEW_ID ? workflow.review : workflow.steps.find((s) => s.id === current);

  // A section that disappears (e.g. purpose changed) falls back to overview.
  useEffect(() => {
    if (!order.includes(current)) setCurrent(OVERVIEW_ID);
  }, [order, current]);

  // Keep ?step= in the address so a reload returns to the same place.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (current === OVERVIEW_ID) url.searchParams.delete("step");
    else {
      url.searchParams.set("step", current);
      url.searchParams.delete("error"); // shown on the overview; don't repeat on reload
    }
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [current]);

  const issueMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const i of issues) if (!m[i.field]) m[i.field] = i.message;
    return m;
  }, [issues]);

  // Errors appear for a section only after the traveler tried to continue
  // from it (or on the review step), not while they're still typing.
  const errorsFor = (s: SectionState | undefined) => {
    if (!s || !(attempted.has(s.id) || current === REVIEW_ID)) return {};
    return Object.fromEntries(s.questions.filter((q) => issueMap[q.id]).map((q) => [q.id, issueMap[q.id]]));
  };

  function setAnswer(id: string, value: unknown) {
    dirty.current = true;
    setMessage("");
    setAnswers((prev) => {
      const next = { ...prev };
      if (value === undefined || value === "") delete next[id];
      else next[id] = value;
      return next;
    });
  }

  function save(after?: (result: SaveResult) => void) {
    if (!editable) return after?.({ valid: true, issues: [] });
    startTransition(async () => {
      try {
        const result = await props.saveAction(caseId, answers);
        dirty.current = false;
        setMessage("Saved");
        after?.(result);
      } catch {
        setMessage("Couldn't save. Check your connection and try again.");
      }
    });
  }

  function go(id: string) {
    setMenuOpen(false);
    if (id === current) return;
    if (dirty.current) save();
    setCurrent(id);
    mainRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function saveAndContinue() {
    const from = current;
    setAttempted((a) => new Set(a).add(from));
    save((result) => {
      // The traveler may have clicked another section while this was saving;
      // don't pull them away from it.
      if (currentRef.current !== from) return;
      const serverIssues = toIssues(result.issues);
      const here = new Set(step?.questions.map((q) => q.id));
      if (serverIssues.some((i) => here.has(i.field))) {
        setMessage("Some answers need attention.");
        return;
      }
      go(order[index + 1] ?? REVIEW_ID);
    });
  }

  function submit() {
    setAttempted(new Set(order));
    startTransition(async () => {
      const result = await props.submitAction(caseId, answers);
      if (result && !result.valid) {
        setIssues(toIssues(result.issues));
        setMessage("Some answers need attention. Sections with a warning sign show where.");
      }
    });
  }

  const onDocumentUploaded = (id: string, doc: KnownDocument) =>
    setDocuments((d) => ({ ...d, [id]: doc }));

  const sidebar = (
    <CaseSidebar
      caseTitle={props.caseTitle}
      subtitle={`${config.tierLabel} · ${props.statusLabel}`}
      statusBadge={props.statusBadge}
      workflow={workflow}
      current={current}
      onSelect={go}
      locked={!editable}
      back={props.backLink}
    />
  );

  const back = index > 0 && (
    <button type="button" onClick={() => go(order[index - 1])} className="btn-secondary">
      <ChevronLeft aria-hidden="true" className="size-4" /> Back
    </button>
  );

  let content: React.ReactNode;
  if (current === OVERVIEW_ID) {
    content = (
      <WorkflowSection
        eyebrow={config.tierLabel}
        title="Overview"
        actions={
          <>
            <span />
            {editable && (
              <button type="button" onClick={() => go(order[1])} className="btn-primary">
                {workflow.completedSteps ? "Continue" : "Start"} <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            )}
          </>
        }
      >
        {props.overview}
      </WorkflowSection>
    );
  } else if (current === REVIEW_ID) {
    content = (
      <ReviewStep
        {...props}
        config={config}
        steps={workflow.steps}
        review={workflow.review}
        allComplete={workflow.allComplete}
        answers={answers}
        documents={documents}
        errors={errorsFor(workflow.review)}
        onChange={setAnswer}
        onDocumentUploaded={onDocumentUploaded}
        onEdit={go}
        back={back}
        pending={pending}
        onSubmit={submit}
      />
    );
  } else if (step) {
    content = (
      <WorkflowSection
        eyebrow={`Section ${index} of ${order.length - 2}`}
        title={step.title}
        description={step.description}
        actions={
          <>
            {back || <span />}
            {editable ? (
              <button type="button" onClick={saveAndContinue} disabled={pending} className="btn-primary">
                {pending ? "Saving…" : "Save and continue"} <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            ) : (
              <button type="button" onClick={() => go(order[index + 1])} className="btn-primary">
                Next <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            )}
          </>
        }
      >
        <DynamicFormRenderer
          caseId={caseId}
          questions={step.questions}
          answers={answers}
          errors={errorsFor(step)}
          onChange={setAnswer}
          documents={documents}
          onDocumentUploaded={onDocumentUploaded}
          readOnly={!editable}
        />
      </WorkflowSection>
    );
  }

  return (
    <div className="min-h-screen bg-[color-mix(in_srgb,var(--color-primary)_2%,var(--color-bg))] lg:flex">
      {/* Mobile: the sidebar becomes a drawer. */}
      <div className="sticky top-0 z-30 flex items-center justify-between bg-[var(--color-bg)]/90 px-4 py-3 shadow-sm backdrop-blur lg:hidden">
        <button type="button" onClick={() => setMenuOpen(true)} className="inline-flex items-center gap-2 text-sm font-medium"
          aria-expanded={menuOpen} aria-controls="case-sidebar">
          <Menu aria-hidden="true" className="size-5" /> Sections
        </button>
        <span className="text-xs text-[var(--color-muted-fg)]">
          {workflow.completedSteps} of {workflow.totalSteps} complete
        </span>
      </div>
      <div
        className={`fixed inset-0 z-40 bg-slate-900/30 transition-opacity duration-300 lg:hidden ${menuOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />
      <aside id="case-sidebar" className={sideNavPanelClass(menuOpen)}>
        <button type="button" onClick={() => setMenuOpen(false)} className="mb-4 self-start lg:hidden" aria-label="Close sections">
          <X aria-hidden="true" className="size-5" />
        </button>
        {sidebar}
      </aside>

      <main ref={mainRef} className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-8 lg:py-14">
        <div key={current}>{content}</div>
        {message && (
          <p role="status" className="mt-4 text-sm text-[var(--color-muted-fg)] animate-in fade-in-0 duration-300">
            {message}
          </p>
        )}
      </main>
    </div>
  );
}

// ─── Review & confirmation ───────────────────────────────────────

function ReviewStep(
  props: Props & {
    config: ReturnType<typeof workflowFor>;
    steps: SectionState[];
    review: SectionState;
    allComplete: boolean;
    answers: Answers;
    documents: Record<string, KnownDocument>;
    errors: Record<string, string>;
    onChange: (id: string, v: unknown) => void;
    onDocumentUploaded: (id: string, doc: KnownDocument) => void;
    onEdit: (id: string) => void;
    back: React.ReactNode;
    pending: boolean;
    onSubmit: () => void;
  },
) {
  const { mode, payment, steps, answers } = props;
  const editable = mode !== "locked";
  const incomplete = steps.filter((s) => s.status !== "complete");

  return (
    <WorkflowSection
      eyebrow="Final step"
      title="Review & confirmation"
      description={editable ? "Check everything once more. You can still change any section." : undefined}
      actions={
        <>
          {props.back || <span />}
          {mode === "correction" ? (
            <button type="button" onClick={props.onSubmit} disabled={props.pending} className="btn-primary">
              {props.pending ? "Sending…" : "Send back for review"}
            </button>
          ) : mode === "draft" && payment && !payment.paid ? (
            payment.canPay ? (
              <Link href={payment.checkoutHref} className="btn-primary">
                Pay {payment.amount}
              </Link>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" disabled className="btn-secondary">
                  Pay {payment.amount}
                </button>
                <button type="button" onClick={props.onSubmit} disabled={props.pending} className="btn-primary">
                  {props.pending ? "Checking…" : "Continue to payment"}
                </button>
              </div>
            )
          ) : payment?.paid ? (
            <Link href={payment.receiptHref} className="btn-secondary">
              View receipt
            </Link>
          ) : null}
        </>
      }
    >
      <div className="space-y-8">
        {editable && incomplete.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-sm">
            <p className="font-medium text-amber-900">Still to do</p>
            <ul className="mt-2 space-y-1">
              {incomplete.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => props.onEdit(s.id)} className="text-amber-900 underline underline-offset-2">
                    {s.title}
                  </button>
                  <span className="text-amber-800"> · {s.problems} {s.problems === 1 ? "answer" : "answers"} needed</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="divide-y divide-[var(--app-line)]">
          {steps.map((s) => (
            <div key={s.id} className="py-5 first:pt-0">
              <div className="mb-3 flex items-center justify-between gap-4">
                <h2 className="text-sm font-semibold">{s.title}</h2>
                {editable && (
                  <button type="button" onClick={() => props.onEdit(s.id)} className="text-xs text-[var(--color-primary)] underline-offset-2 hover:underline">
                    Edit
                  </button>
                )}
              </div>
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                {s.questions.map((q) => (
                  <div key={q.id} className="contents">
                    <dt className="text-[var(--color-muted-fg)]">{q.label}</dt>
                    <dd className="break-words">{formatAnswer(q, answers[q.id], props.documents)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>

        {props.review.questions.length > 0 && (
          <div className="space-y-6 border-t border-[var(--app-line)] pt-6">
            <h2 className="text-sm font-semibold">Declarations</h2>
            <DynamicFormRenderer
              caseId={props.caseId}
              questions={props.review.questions}
              answers={answers}
              errors={props.errors}
              onChange={props.onChange}
              documents={props.documents}
              onDocumentUploaded={props.onDocumentUploaded}
              readOnly={!editable}
            />
          </div>
        )}

        {editable && (
          <div className="rounded-xl bg-[var(--app-navy-tint)] p-4 text-sm leading-6">
            <p className="font-medium">What happens next</p>
            <p className="text-[var(--color-muted-fg)]">{props.config.afterSubmit}</p>
            {payment?.note && !payment.paid && (
              <p className="mt-2 font-medium text-amber-900">{payment.note}</p>
            )}
            {payment && !payment.paid && (
              <p className="mt-2 text-[var(--color-muted-fg)]">
                eTAhelp service fee: <strong className="text-[var(--color-fg)]">{payment.amount}</strong>. The
                government eTA fee is paid separately on the official portal.
              </p>
            )}
          </div>
        )}
      </div>
    </WorkflowSection>
  );
}

function formatAnswer(q: RequirementQuestion, value: unknown, docs: Record<string, KnownDocument>) {
  if (value === undefined || value === null || value === "") {
    return <span className="text-[var(--color-muted-fg)]">Not answered</span>;
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (q.type === "file" && Array.isArray(value)) {
    return value.map((id) => docs[id]?.name ?? "Document").join(", ");
  }
  if (q.type === "country" && typeof value === "string") {
    try {
      return new Intl.DisplayNames(["en"], { type: "region" }).of(value) ?? value;
    } catch {
      return value;
    }
  }
  if ("options" in q) {
    const label = (v: unknown) => q.options.find((o) => o.value === v)?.label ?? String(v);
    return Array.isArray(value) ? value.map(label).join(", ") : label(value);
  }
  return Array.isArray(value) ? value.join(", ") : String(value);
}
