"use client";

import { useMemo } from "react";
import type { RequirementQuestion } from "@etahelp/validation";
import { DocumentUploadPanel, type KnownDocument } from "./document-upload-panel";

type Answers = Record<string, unknown>;

type A11y = {
  id: string;
  "aria-required"?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  disabled?: boolean;
};

interface Props {
  caseId: string;
  questions: RequirementQuestion[];
  answers: Answers;
  /** Messages to show under fields, by question id. */
  errors: Record<string, string>;
  onChange: (questionId: string, value: unknown) => void;
  documents: Record<string, KnownDocument>;
  onDocumentUploaded: (id: string, doc: KnownDocument) => void;
  readOnly?: boolean;
}

/** Renders any list of questionnaire questions as one form section. */
export function DynamicFormRenderer(props: Props) {
  return (
    <div className="space-y-7">
      {props.questions.map((q) => (
        <Field key={q.id} question={q} {...props} />
      ))}
    </div>
  );
}

function Field({
  question: q,
  caseId,
  answers,
  errors,
  onChange,
  documents,
  onDocumentUploaded,
  readOnly,
}: Props & { question: RequirementQuestion }) {
  const id = `q_${q.id}`;
  const error = errors[q.id];
  const errorId = error ? `${id}_error` : undefined;
  const value = answers[q.id];
  const set = (v: unknown) => onChange(q.id, v);
  const a11y: A11y = {
    id,
    "aria-required": q.required || undefined,
    "aria-invalid": !!error || undefined,
    "aria-describedby": errorId,
    disabled: readOnly,
  };

  return (
    <div className="animate-in fade-in-0 duration-300">
      {q.type === "boolean" && q.mustBeTrue ? (
        // Declarations read best as one sentence next to a tick box.
        <label htmlFor={id} className="flex items-start gap-3 text-sm leading-6">
          <input
            {...a11y}
            type="checkbox"
            checked={value === true}
            onChange={(e) => set(e.target.checked)}
            className="mt-1 size-4 accent-[var(--color-primary)]"
          />
          <span id={`${id}_label`} className="font-medium">
            {q.label}
          </span>
        </label>
      ) : (
        <>
          <label id={`${id}_label`} htmlFor={id} className="block text-sm font-medium">
            {q.label}
            {!q.required && (
              <span className="ml-1 font-normal text-[var(--color-muted-fg)]">(optional)</span>
            )}
          </label>
          {q.helpText && <p className="mt-1 text-xs leading-5 text-[var(--color-muted-fg)]">{q.helpText}</p>}
          <div className="mt-2">
            <Input q={q} value={value} set={set} a11y={a11y} caseId={caseId} error={!!error}
              documents={documents} onDocumentUploaded={onDocumentUploaded} readOnly={readOnly} />
          </div>
        </>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-xs font-medium text-amber-800 animate-in fade-in-0 slide-in-from-top-1 duration-200">
          {error}
        </p>
      )}
    </div>
  );
}

const REGION_EXCLUDE = new Set(["EU", "EZ", "UN", "QO", "XA", "XB", "ZZ"]);

/** Every country/territory with an English name, A–Z by name. */
function useCountries() {
  return useMemo(() => {
    const names = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
    const list: { code: string; name: string }[] = [];
    for (let a = 65; a <= 90; a++) {
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        if (REGION_EXCLUDE.has(code)) continue;
        const name = names.of(code);
        if (name && name !== code) list.push({ code, name });
      }
    }
    return list.sort((x, y) => x.name.localeCompare(y.name));
  }, []);
}

function Input({
  q,
  value,
  set,
  a11y,
  caseId,
  error,
  documents,
  onDocumentUploaded,
  readOnly,
}: {
  q: RequirementQuestion;
  value: unknown;
  set: (v: unknown) => void;
  a11y: A11y;
  caseId: string;
  error: boolean;
  documents: Record<string, KnownDocument>;
  onDocumentUploaded: (id: string, doc: KnownDocument) => void;
  readOnly?: boolean;
}) {
  const countries = useCountries();
  const str = typeof value === "string" ? value : "";

  switch (q.type) {
    case "text":
      return (q.maxLength ?? 0) > 250 ? (
        <textarea {...a11y} rows={3} maxLength={q.maxLength} value={str}
          onChange={(e) => set(e.target.value)} className="app-input resize-y" />
      ) : (
        <input {...a11y} type="text" maxLength={q.maxLength} value={str}
          onChange={(e) => set(e.target.value)} className="app-input" />
      );
    case "email":
      return <input {...a11y} type="email" autoComplete="email" value={str} onChange={(e) => set(e.target.value)} className="app-input" />;
    case "phone":
      return <input {...a11y} type="tel" autoComplete="tel" value={str} onChange={(e) => set(e.target.value)} className="app-input" />;
    case "number":
      return (
        <input {...a11y} type="number" min={q.min} max={q.max} value={typeof value === "number" ? value : ""}
          onChange={(e) => set(e.target.value === "" ? undefined : Number(e.target.value))} className="app-input" />
      );
    case "date":
      return (
        <input {...a11y} type="date" min={q.minDate} max={q.maxDate} value={str}
          onChange={(e) => set(e.target.value || undefined)} className="app-input max-w-xs" />
      );
    case "select":
      return (
        <select {...a11y} value={str} onChange={(e) => set(e.target.value || undefined)} className="app-input">
          <option value="">Select…</option>
          {q.options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      );
    case "country":
      return (
        <select {...a11y} value={str} onChange={(e) => set(e.target.value || undefined)} className="app-input"
          suppressHydrationWarning>
          <option value="">Select a country…</option>
          {(q.allowedCountries
            ? countries.filter((c) => q.allowedCountries!.includes(c.code))
            : countries
          ).map((c) => (
            <option key={c.code} value={c.code} suppressHydrationWarning>{c.name}</option>
          ))}
        </select>
      );
    case "boolean":
      return (
        <div role="radiogroup" id={a11y.id} aria-labelledby={`${a11y.id}_label`}
          aria-required={q.required || undefined} aria-invalid={error || undefined}
          aria-describedby={a11y["aria-describedby"]} className="flex gap-3">
          {[{ label: "Yes", v: true }, { label: "No", v: false }].map((o) => (
            <label key={o.label}
              className={`flex min-w-24 cursor-pointer items-center gap-2 rounded-lg border px-4 py-2.5 text-sm transition-colors duration-150 ${
                value === o.v ? "border-[var(--color-primary)] bg-[var(--app-navy-tint)]" : "border-[var(--app-line-strong)]"
              }`}>
              <input type="radio" name={a11y.id} checked={value === o.v} disabled={readOnly}
                onChange={() => set(o.v)} className="accent-[var(--color-primary)]" />
              {o.label}
            </label>
          ))}
        </div>
      );
    case "multiselect": {
      const arr = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div role="group" aria-labelledby={`${a11y.id}_label`} className="space-y-2">
          {q.options.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={arr.includes(o.value)} disabled={readOnly}
                onChange={(e) => set(e.target.checked ? [...arr, o.value] : arr.filter((v) => v !== o.value))} />
              {o.label}
            </label>
          ))}
        </div>
      );
    }
    case "file":
      return (
        <DocumentUploadPanel
          caseId={caseId}
          questionId={q.id}
          accept={q.allowedMimeTypes}
          maxSizeBytes={q.maxSizeBytes}
          maxFiles={q.maxFiles}
          value={Array.isArray(value) ? (value as string[]) : []}
          onChange={(ids) => set(ids.length ? ids : undefined)}
          known={documents}
          onUploaded={onDocumentUploaded}
          inputId={a11y.id}
          describedBy={a11y["aria-describedby"]}
          invalid={error}
          disabled={readOnly}
        />
      );
    default:
      return null;
  }
}
