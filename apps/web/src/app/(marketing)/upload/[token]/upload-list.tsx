"use client";

import { useState } from "react";
import { DocumentUploadPanel, type KnownDocument } from "@/components/workspace/document-upload-panel";

interface Item {
  id: string;
  label: string;
  helpText?: string;
  required: boolean;
  accept: string[];
  maxSizeBytes: number;
  maxFiles: number;
  files: { id: string; name: string }[];
}

/** One upload area per document; each file is attached to the application as soon as it's checked. */
export function UploadList({ token, caseId, items }: { token: string; caseId: string; items: Item[] }) {
  const [values, setValues] = useState<Record<string, string[]>>(
    Object.fromEntries(items.map((i) => [i.id, i.files.map((f) => f.id)])),
  );
  const [known, setKnown] = useState<Record<string, KnownDocument>>(
    Object.fromEntries(items.flatMap((i) => i.files.map((f) => [f.id, { name: f.name }]))),
  );
  return (
    <ul className="space-y-6">
      {items.map((q) => {
        const inputId = `upload-${q.id}`;
        const done = (values[q.id] ?? []).length > 0;
        return (
          <li key={q.id} className="app-card space-y-3 p-6">
            <div>
              <label htmlFor={inputId} className="font-semibold">
                {q.label}
              </label>
              <span className={`ml-2 text-xs ${done ? "text-[var(--app-green-ink)]" : "text-[var(--color-muted-fg)]"}`}>
                {done ? "Uploaded" : q.required ? "Needed" : "Optional"}
              </span>
              {q.helpText && <p className="mt-1 text-sm text-[var(--color-muted-fg)]">{q.helpText}</p>}
            </div>
            <DocumentUploadPanel
              caseId={caseId}
              questionId={q.id}
              accept={q.accept}
              maxSizeBytes={q.maxSizeBytes}
              maxFiles={q.maxFiles}
              value={values[q.id] ?? []}
              onChange={(ids) => setValues((v) => ({ ...v, [q.id]: ids }))}
              known={known}
              onUploaded={(id, doc) => setKnown((k) => ({ ...k, [id]: doc }))}
              inputId={inputId}
              uploadToken={token}
            />
          </li>
        );
      })}
    </ul>
  );
}
