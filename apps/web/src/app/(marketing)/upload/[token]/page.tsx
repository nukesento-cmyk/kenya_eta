import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { PageLoader } from "@/components/approval-loader";
import { attachedFiles, getUploadByToken, visibleFileQuestions } from "@/features/org/traveler-uploads";
import { UploadList } from "./upload-list";

// A personal link: keep it out of search engines and other sites' logs.
export const metadata: Metadata = {
  title: "Upload your documents",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function Upload({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const view = await getUploadByToken(token);

  const shell = (children: React.ReactNode) => (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="font-serif text-3xl font-semibold tracking-tight">Upload your documents</h1>
      {children}
    </div>
  );

  if (!view) return shell(<p>This link isn&apos;t valid. If someone is preparing an application for you, ask them for a new link.</p>);
  if (!view.open) {
    return shell(
      <p>
        {view.expired
          ? `This link has expired. Ask ${view.organizationName} to send you a new one.`
          : `This application can't take new documents at the moment. If something needs changing, contact ${view.organizationName}.`}
      </p>,
    );
  }

  const questions = visibleFileQuestions(view.definition, view.answers);
  const files = await attachedFiles(view.caseId, view.answers, questions);
  const asker = view.requestedBy ? `${view.requestedBy} at ${view.organizationName}` : view.organizationName;

  return shell(
    <>
      <div className="space-y-3 text-sm leading-6">
        <p className="text-base">
          Hello {view.fullName}. <strong>{asker}</strong> is preparing a Kenya eTA application for you with eTAhelp, a private
          assistance service. We&apos;re not the Government of Kenya.
        </p>
        <p>
          Upload what you have below; each file is added to your application as soon as it&apos;s checked, and you can come
          back to this link to add the rest. Use clear scans or photos of the originals. Before anything is paid for,
          you&apos;ll get a separate email to check and confirm all your details. How we handle your documents is in our{" "}
          <Link href="/privacy#organisations" className="underline">
            Privacy Notice
          </Link>
          .
        </p>
      </div>
      {questions.length === 0 ? (
        <p className="app-card p-6 text-sm">No documents are needed yet. {view.organizationName} will let you know if that changes.</p>
      ) : (
        <UploadList
          token={token}
          caseId={view.caseId}
          items={questions.map((q) => ({
            id: q.id,
            label: q.label,
            helpText: q.helpText,
            required: !!q.required,
            accept: q.allowedMimeTypes,
            maxSizeBytes: q.maxSizeBytes,
            maxFiles: q.maxFiles,
            files: files[q.id] ?? [],
          }))}
        />
      )}
      <p className="text-xs text-[var(--color-muted-fg)]">
        Some documents depend on your trip (for example, an invitation letter for business travel), so {view.organizationName} may
        ask you for more later. If you don&apos;t know {view.organizationName}, don&apos;t upload anything and let us know.
      </p>
    </>,
  );
}

export default function UploadPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<PageLoader label="Loading your application…" />}>
      <Upload params={params} />
    </Suspense>
  );
}
