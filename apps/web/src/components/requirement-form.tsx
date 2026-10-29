"use client";

import { useState, useTransition } from "react";
import type {
  RequirementDefinition,
  RequirementQuestion,
  Condition,
} from "@etahelp/validation";
import { DocumentUploader } from "./document-uploader";

type Answers = Record<string, unknown>;

interface Props {
  caseId: string;
  definition: RequirementDefinition;
  initialAnswers: Answers;
  onSave: (caseId: string, answers: Answers) => Promise<{ valid: boolean; issues: unknown[] }>;
  /** May return validation issues instead of redirecting. */
  onComplete: (
    caseId: string,
    answers: Answers,
  ) => Promise<void | { valid: boolean; issues: unknown[] }>;
  /** Text of the main button, e.g. "Continue" or "Send back for review". */
  submitLabel?: string;
}

export function RequirementForm({
  caseId,
  definition,
  initialAnswers,
  onSave,
  onComplete,
  submitLabel = "Continue",
}: Props) {
  const [answers, setAnswers] = useState<Answers>(initialAnswers);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<string>("");

  function setAnswer(id: string, value: unknown) {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  }

  const visibleQuestions = definition.questions.filter((q) =>
    q.visibleWhen ? evaluate(q.visibleWhen, answers) : true,
  );

  function handleSave() {
    startTransition(async () => {
      const result = await onSave(caseId, answers);
      if (result.valid) {
        setIssues({});
        setStatus("Saved.");
      } else {
        setIssues(issuesToMap(result.issues));
        setStatus("Fix the highlighted fields.");
      }
    });
  }

  function handleComplete() {
    startTransition(async () => {
      const result = await onComplete(caseId, answers);
      // On success the server redirects; we only get here with problems.
      if (result && !result.valid) {
        setIssues(issuesToMap(result.issues));
        setStatus("Fix the highlighted fields.");
      }
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleComplete();
      }}
      className="space-y-6"
    >
      {visibleQuestions.map((q) => (
        <QuestionField
          key={q.id}
          question={q}
          value={answers[q.id]}
          error={issues[q.id]}
          onChange={(v) => setAnswer(q.id, v)}
          caseId={caseId}
        />
      ))}

      {Object.keys(issues).length > 0 && (
        <p className="text-sm text-red-700">Fix the highlighted fields before continuing.</p>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={pending}
          className="px-4 py-2 rounded-md border border-[var(--color-primary)] text-sm"
        >
          Save draft
        </button>
        <button
          type="submit"
          disabled={pending}
          className="px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] text-sm font-medium"
        >
          {submitLabel}
        </button>
      </div>
      {status && (
        <p role="status" className="text-xs text-[var(--color-muted)]">
          {status}
        </p>
      )}
    </form>
  );
}

// ─── Question field ─────────────────────────────────────────────

function QuestionField({
  question,
  value,
  error,
  onChange,
  caseId,
}: {
  question: RequirementQuestion;
  value: unknown;
  error?: string;
  onChange: (v: unknown) => void;
  caseId: string;
}) {
  // Ties the visible label (and any error) to the input, for screen readers
  // and for tests that find fields by label.
  const inputId = `q_${question.id}`;
  const errorId = `${inputId}_error`;
  return (
    <div>
      <label id={`${inputId}_label`} htmlFor={inputId} className="block text-sm font-medium">
        {question.label}
        {question.required && <span className="text-red-600" aria-hidden="true"> *</span>}
      </label>
      {question.helpText && (
        <p className="text-xs text-[var(--color-muted)] mt-1">{question.helpText}</p>
      )}
      <div className="mt-2">
        {renderInput(question, value, onChange, caseId, {
          id: inputId,
          required: !!question.required,
          invalid: !!error,
          errorId: error ? errorId : undefined,
        })}
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

// ─── Input renderer ─────────────────────────────────────────────

function renderInput(
  q: RequirementQuestion,
  value: unknown,
  onChange: (v: unknown) => void,
  caseId: string,
  field: { id: string; required: boolean; invalid: boolean; errorId?: string },
) {
  const common =
    "w-full px-3 py-2 rounded-md border border-[var(--color-muted)] bg-white text-sm";
  const a11y = {
    id: field.id,
    "aria-required": field.required || undefined,
    "aria-invalid": field.invalid || undefined,
    "aria-describedby": field.errorId,
  };

  switch (q.type) {
    case "text":
    case "email":
    case "phone":
      return (
        <input
          {...a11y}
          type={q.type === "email" ? "email" : q.type === "phone" ? "tel" : "text"}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          className={common}
        />
      );

    case "number":
      return (
        <input
          {...a11y}
          type="number"
          min={q.min}
          max={q.max}
          value={typeof value === "number" ? value : ""}
          onChange={(e) =>
            onChange(e.target.value === "" ? undefined : Number(e.target.value))
          }
          className={common}
        />
      );

    case "date":
      return (
        <input
          {...a11y}
          type="date"
          min={q.minDate}
          max={q.maxDate}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value || undefined)}
          className={common}
        />
      );

    case "boolean":
      return (
        <label className="flex items-center gap-2 text-sm">
          <input
            {...a11y}
            type="checkbox"
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
          />
          Yes
        </label>
      );

    case "select":
      return (
        <select
          {...a11y}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value || undefined)}
          className={common}
        >
          <option value="">Select…</option>
          {q.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );

    case "multiselect": {
      const arr = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div role="group" aria-labelledby={`${field.id}_label`} className="space-y-1">
          {q.options.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={arr.includes(o.value)}
                onChange={(e) => {
                  const next = e.target.checked
                    ? [...arr, o.value]
                    : arr.filter((v) => v !== o.value);
                  onChange(next);
                }}
              />
              {o.label}
            </label>
          ))}
        </div>
      );
    }

    case "country":
      return (
        <input
          {...a11y}
          type="text"
          placeholder="KE"
          maxLength={2}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className={common}
        />
      );

    case "file": {
      const initial = Array.isArray(value) ? (value as string[]) : [];
      return (
        <DocumentUploader
          caseId={caseId}
          questionId={q.id}
          accept={q.allowedMimeTypes}
          maxSizeBytes={q.maxSizeBytes}
          maxFiles={q.maxFiles}
          initialDocumentIds={initial}
          onDocumentsChange={onChange}
          inputId={field.id}
        />
      );
    }

    default:
      return null;
  }
}

// ─── Condition evaluation (mirrors server) ──────────────────────

function evaluate(c: Condition, answers: Answers): boolean {
  if (c.all) return c.all.every((x) => evaluate(x, answers));
  if (c.any) return c.any.some((x) => evaluate(x, answers));
  if (!c.field || !c.operator) return false;
  const actual = answers[c.field];
  switch (c.operator) {
    case "answered":
      return actual !== undefined && actual !== null && actual !== "";
    case "eq":
      return Object.is(actual, c.value);
    case "neq":
      return !Object.is(actual, c.value);
    case "in":
      return Array.isArray(c.value) && c.value.some((v) => Object.is(v, actual));
    case "not_in":
      return Array.isArray(c.value) && !c.value.some((v) => Object.is(v, actual));
  }
}

function issuesToMap(issues: unknown[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const i of issues) {
    if (typeof i === "object" && i && "field" in i && "message" in i) {
      const issue = i as { field: string; message: string };
      map[issue.field] = issue.message;
    }
  }
  return map;
}