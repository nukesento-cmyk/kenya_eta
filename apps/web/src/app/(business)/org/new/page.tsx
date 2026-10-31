import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { PageLoader } from "@/components/approval-loader";
import { CreateOrgForm } from "@/components/org/create-org-form";

async function NewOrg({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await connection();
  await requireUser();
  const { error } = await searchParams;
  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">Another business account</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--color-muted-fg)]">
          For a separate organisation, for example a second company or a client you manage. You&apos;ll switch between them
          at the top of the Business pages. <Link href="/org" className="underline">Back to Business</Link>
        </p>
      </header>
      {error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {error}
        </p>
      )}
      <CreateOrgForm from="new" />
    </div>
  );
}

export default function NewOrgPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <Suspense fallback={<PageLoader label="Loading…" />}>
      <NewOrg searchParams={searchParams} />
    </Suspense>
  );
}
