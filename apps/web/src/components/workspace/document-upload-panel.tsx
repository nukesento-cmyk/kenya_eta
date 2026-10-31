"use client";

import { useState } from "react";
import { CloudUpload, FileText, Check } from "lucide-react";

export interface KnownDocument {
  name: string;
}

interface Props {
  caseId: string;
  questionId: string;
  accept: string[];
  maxSizeBytes: number;
  maxFiles: number;
  /** Document ids currently in the answer. */
  value: string[];
  onChange: (ids: string[]) => void;
  /** Names of documents already on the case, by id. */
  known: Record<string, KnownDocument>;
  onUploaded: (id: string, doc: KnownDocument) => void;
  inputId: string;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
  /**
   * A traveler's upload link (eTAhelp Business): upload with the link's token
   * instead of a signed-in session. The server attaches each file itself.
   */
  uploadToken?: string;
}

const TYPE_NAMES: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPEG",
  "image/png": "PNG",
};

/**
 * Upload area for one document question. Shows the files already attached
 * (also after navigating away and back), lets the traveler remove them, and
 * replaces the file when only one is allowed.
 */
export function DocumentUploadPanel({
  caseId,
  questionId,
  accept,
  maxSizeBytes,
  maxFiles,
  value,
  onChange,
  known,
  onUploaded,
  inputId,
  describedBy,
  invalid,
  disabled,
  uploadToken,
}: Props) {
  const api = uploadToken ? "/api/traveler-upload" : "/api/documents";
  const who = uploadToken ? { token: uploadToken } : { caseId };
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [dragging, setDragging] = useState(false);
  const full = value.length >= maxFiles && maxFiles > 1;

  async function upload(file: File) {
    if (file.size > maxSizeBytes) {
      setStatus(`That file is too large (maximum ${Math.round(maxSizeBytes / 1024 / 1024)} MB).`);
      return;
    }
    if (!accept.includes(file.type)) {
      setStatus(`Please use ${accept.map((t) => TYPE_NAMES[t] ?? t).join(", ")}.`);
      return;
    }
    if (full) {
      setStatus(`You can attach up to ${maxFiles} files here. Remove one first.`);
      return;
    }

    setBusy(true);
    setStatus("Uploading…");
    try {
      const urlRes = await fetch(`${api}/upload-url`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...who, questionId, filename: file.name, mimeType: file.type, sizeBytes: file.size }),
      });
      if (!urlRes.ok) {
        const body = await urlRes.json().catch(() => null);
        setStatus(`Upload failed: ${body?.error ?? "please try again."}`);
        return;
      }
      const { uploadUrl, storageKey } = (await urlRes.json()) as { uploadUrl: string; storageKey: string };

      const put = await fetch(uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file });
      if (!put.ok) {
        setStatus("Upload failed. Please try again.");
        return;
      }

      setStatus("Checking the file…");
      const regRes = await fetch(`${api}/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...who, questionId, storageKey, originalName: file.name, mimeType: file.type, sizeBytes: file.size }),
      });
      if (!regRes.ok) {
        const body = await regRes.json().catch(() => null);
        setStatus(body?.error ?? "We couldn't accept that file.");
        return;
      }
      const { documentId } = (await regRes.json()) as { documentId: string };
      onUploaded(documentId, { name: file.name });
      // One file allowed: the new one replaces the old.
      onChange(maxFiles === 1 ? [documentId] : [...value, documentId]);
      setStatus(`Uploaded ${file.name}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file && !busy && !disabled) void upload(file);
        }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-7 text-center text-sm transition-colors duration-200 ${
          dragging
            ? "border-[var(--color-primary)] bg-[var(--app-navy-tint)]"
            : invalid
              ? "border-amber-600 bg-amber-50/40"
              : "border-[var(--app-line-strong)] hover:bg-[var(--app-navy-tint)]"
        } ${busy || disabled ? "pointer-events-none opacity-60" : ""}`}
      >
        <CloudUpload aria-hidden="true" className="size-6 text-[var(--color-primary)]" strokeWidth={1.5} />
        <span className="font-medium">
          {value.length && maxFiles === 1 ? "Replace file" : "Choose a file"}{" "}
          <span className="font-normal text-[var(--color-muted-fg)]">or drag it here</span>
        </span>
        <span className="text-xs text-[var(--color-muted-fg)]">
          {accept.map((t) => TYPE_NAMES[t] ?? t).join(", ")} · up to {Math.round(maxSizeBytes / 1024 / 1024)} MB
          {maxFiles > 1 ? ` · up to ${maxFiles} files` : ""}
        </span>
      </label>
      <input
        id={inputId}
        type="file"
        accept={accept.join(",")}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        disabled={busy || disabled || full}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file);
        }}
        className="sr-only"
      />

      {value.length > 0 && (
        <ul className="space-y-2">
          {value.map((id) => (
            <li
              key={id}
              className="flex items-center gap-3 rounded-lg border border-[var(--app-line)] bg-[var(--color-bg)] px-3 py-2 text-sm animate-in fade-in-0 slide-in-from-top-1 duration-300"
            >
              <FileText aria-hidden="true" className="size-4 shrink-0 text-[var(--color-muted-fg)]" />
              <span className="min-w-0 flex-1 truncate">{known[id]?.name ?? "Uploaded document"}</span>
              <Check aria-hidden="true" className="size-4 text-[var(--app-green-ink)]" />
              {!disabled && !uploadToken && (
                <button
                  type="button"
                  onClick={() => onChange(value.filter((v) => v !== id))}
                  className="text-xs text-[var(--color-muted-fg)] underline-offset-2 hover:underline"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {status && (
        <p role="status" className="text-xs text-[var(--color-muted-fg)]">
          {status}
        </p>
      )}
    </div>
  );
}
