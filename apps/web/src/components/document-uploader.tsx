"use client";

import { useState } from "react";

interface Props {
  caseId: string;
  questionId: string;
  accept: string[];
  maxSizeBytes: number;
  maxFiles: number;
  initialDocumentIds: string[];
  onDocumentsChange: (ids: string[]) => void;
  /** id for the file input, so the question label points at it. */
  inputId?: string;
}

interface UploadedDoc {
  documentId: string;
  originalName: string;
}

export function DocumentUploader({
  caseId,
  questionId,
  accept,
  maxSizeBytes,
  maxFiles,
  initialDocumentIds,
  onDocumentsChange,
  inputId,
}: Props) {
  const [docs, setDocs] = useState<UploadedDoc[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>("");

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > maxSizeBytes) {
      setStatus(`File too large (max ${Math.round(maxSizeBytes / 1024 / 1024)} MB).`);
      return;
    }
    if (!accept.includes(file.type)) {
      setStatus(`Unsupported type: ${file.type}`);
      return;
    }
    if (docs.length >= maxFiles) {
      setStatus(`Maximum ${maxFiles} file(s) for this question.`);
      return;
    }

    setBusy(true);
    setStatus("Preparing upload…");

    try {
      const urlRes = await fetch("/api/documents/upload-url", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          caseId,
          questionId,
          filename: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        }),
      });
      if (!urlRes.ok) {
        setStatus(`Upload failed: ${await urlRes.text()}`);
        return;
      }
      const { uploadUrl, storageKey } = (await urlRes.json()) as {
        uploadUrl: string;
        storageKey: string;
      };

      setStatus("Uploading…");
      const put = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "content-type": file.type },
        body: file,
      });
      if (!put.ok) {
        setStatus("Upload failed.");
        return;
      }

      setStatus("Registering…");
      const regRes = await fetch("/api/documents/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          caseId,
          questionId,
          storageKey,
          originalName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        }),
      });
      if (!regRes.ok) {
        setStatus(`Register failed: ${await regRes.text()}`);
        return;
      }
      const { documentId } = (await regRes.json()) as { documentId: string };

      const next = [...docs, { documentId, originalName: file.name }];
      setDocs(next);
      onDocumentsChange(next.map((d) => d.documentId));
      setStatus(`Uploaded ${file.name}`);
    } finally {
      setBusy(false);
    }
  }

  function remove(index: number) {
    const next = docs.filter((_, i) => i !== index);
    setDocs(next);
    onDocumentsChange(next.map((d) => d.documentId));
  }

  return (
    <div className="space-y-2">
      <input
        id={inputId}
        type="file"
        accept={accept.join(",")}
        onChange={handleFile}
        disabled={busy || docs.length >= maxFiles}
        className="block w-full text-sm"
      />
      {status && (
        <p role="status" className="text-xs text-[var(--color-muted)]">
          {status}
        </p>
      )}
      {docs.length > 0 && (
        <ul className="text-xs space-y-1">
          {docs.map((d, i) => (
            <li key={d.documentId} className="flex items-center gap-2">
              <span className="text-[var(--color-fg)]">{d.originalName}</span>
              <button
                type="button"
                onClick={() => remove(i)}
                className="text-red-600 underline"
              >
                remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* Initial document IDs (from server) are submitted as the answer value */}
      <input
        type="hidden"
        name={`file_${questionId}`}
        value={JSON.stringify([
          ...initialDocumentIds,
          ...docs.map((d) => d.documentId),
        ])}
        readOnly
      />
    </div>
  );
}