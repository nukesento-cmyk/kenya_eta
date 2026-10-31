import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { AnswerList } from "@/components/answer-list";
import { getConfirmationByToken } from "@/features/org/cases";
import { getCaseForStaff, listDocumentsForCase } from "@/features/cases/service";
import { respondAction } from "./actions";
import { PageLoader } from "@/components/approval-loader";

// A personal link: keep it out of search engines and other sites' logs.
export const metadata: Metadata = {
  title: "Confirm your details",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Params = { error?: string };

async function Confirm({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Params> }) {
  await connection();
  const [{ token }, { error }] = await Promise.all([params, searchParams]);
  const view = await getConfirmationByToken(token);

  const shell = (children: React.ReactNode) => (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="font-serif text-3xl font-semibold tracking-tight">Confirm your Kenya eTA details</h1>
      {children}
    </div>
  );

  if (!view) return shell(<p>This link isn&apos;t valid. If someone is preparing an application for you, ask them for a new link.</p>);
  if (view.consentStatus === "confirmed") {
    return shell(
      <p className="flex items-start gap-2 rounded-xl bg-[var(--app-green-tint)] p-4 text-[var(--app-green-ink)]">
        <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        Thank you, {view.fullName}. You&apos;ve confirmed your details, and {view.organizationName} has been told.
      </p>,
    );
  }
  if (view.consentStatus === "declined") {
    return shell(<p>Thank you. We&apos;ve told {view.organizationName} that something isn&apos;t right. They&apos;ll fix it and send you a new link.</p>);
  }
  if (view.expired || view.consentStatus !== "pending") {
    return shell(<p>This link has expired. Ask {view.organizationName} to send you a new one.</p>);
  }

  const c = await getCaseForStaff(view.caseId);
  if (!c) return shell(<p>This application is no longer available.</p>);
  const docs = await listDocumentsForCase(view.caseId);
  const asker = view.requestedBy ? `${view.requestedBy} at ${view.organizationName}` : view.organizationName;

  return shell(
    <>
      <div className="space-y-3 text-sm leading-6">
        <p className="text-base">
          Hello {view.fullName}. <strong>{asker}</strong> is preparing a Kenya eTA application for you with eTAhelp, a private
          assistance service. We&apos;re not the Government of Kenya.
        </p>
        <p>
          Please check that everything below is correct and that you agree to it being used for your application. Nothing is
          paid for or submitted until you confirm. Your details are handled as described in our{" "}
          <Link href="/privacy#organisations" className="underline">
            Privacy Notice
          </Link>
          .
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {error}
        </p>
      )}

      <section aria-labelledby="details-title" className="app-card space-y-4 p-6">
        <h2 id="details-title" className="font-semibold">
          Your details
        </h2>
        <AnswerList definition={c.definition} answers={c.answers} />
        {docs.length > 0 && (
          <div className="text-sm">
            <h3 className="mb-2 font-semibold">Documents</h3>
            <ul className="list-disc space-y-1 pl-5">
              {docs.map((d) => (
                <li key={d.id} className="break-words">
                  {d.originalName}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <form action={respondAction} className="app-card space-y-3 p-6">
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="decision" value="confirm" />
          <h2 className="font-semibold">Everything is correct</h2>
          <p className="text-sm text-[var(--color-muted-fg)]">
            I confirm these details are mine and correct, and I agree to {view.organizationName} and eTAhelp using them to prepare
            my Kenya eTA application.
          </p>
          <button className="btn-primary w-full">Confirm my details</button>
        </form>
        <form action={respondAction} className="app-card space-y-3 p-6">
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="decision" value="decline" />
          <h2 className="font-semibold">Something isn&apos;t right</h2>
          <label htmlFor="decline-reason" className="block text-sm text-[var(--color-muted-fg)]">
            Tell {view.organizationName} what to fix (or that you didn&apos;t ask for this).
          </label>
          <textarea id="decline-reason" name="reason" required minLength={3} maxLength={2000} rows={3} className="app-input py-2.5" />
          <button className="btn-secondary w-full">Send</button>
        </form>
      </div>
    </>,
  );
}

export default function ConfirmPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={<PageLoader label="Loading your details…" />}>
      <Confirm params={params} searchParams={searchParams} />
    </Suspense>
  );
}
