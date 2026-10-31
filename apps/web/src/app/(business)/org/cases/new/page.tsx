import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getMembership } from "@/features/org/organizations";
import { ORG_SERVICES } from "@/features/org/cases";
import { OrgFrame } from "@/components/org/org-frame";
import { createOrgCaseAction } from "../../actions";
import { PageLoader } from "@/components/approval-loader";

type Params = { error?: string };

async function NewCase({ searchParams }: { searchParams: Promise<Params> }) {
  await connection();
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const membership = await getMembership(user.id);
  if (!membership) redirect("/org");

  return (
    <OrgFrame membership={membership} params={params}>
      <form action={createOrgCaseAction} className="app-card max-w-2xl space-y-5 p-6">
        <div>
          <h2 className="font-semibold">New case for a traveler</h2>
          <p className="mt-1 text-sm text-[var(--color-muted-fg)]">
            You fill in the details. When they&apos;re complete, the traveler gets an email to check and confirm them; you pay
            after they have.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="traveler-name" className="text-sm font-medium">
              Traveler&apos;s full name
            </label>
            <input id="traveler-name" name="travelerName" required minLength={2} maxLength={120} className="app-input mt-1.5" />
            <p className="mt-1.5 text-xs text-[var(--color-muted-fg)]">As on their passport.</p>
          </div>
          <div>
            <label htmlFor="traveler-email" className="text-sm font-medium">
              Traveler&apos;s email
            </label>
            <input id="traveler-email" name="travelerEmail" type="email" required maxLength={254} className="app-input mt-1.5" />
            <p className="mt-1.5 text-xs text-[var(--color-muted-fg)]">Their own address: they confirm their details there.</p>
          </div>
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Service</legend>
          <div className="mt-2 space-y-2">
            {Object.entries(ORG_SERVICES).map(([code, label], i) => (
              <label key={code} className="flex min-h-11 items-center gap-3 rounded-lg border border-[var(--app-line)] px-3 text-sm">
                <input type="radio" name="serviceCode" value={code} defaultChecked={i === 0} required className="size-4" />
                {label}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-muted-fg)]">
            Prices are on the <a href="/pricing" className="underline">Pricing</a> page; each case is paid for separately.
          </p>
        </fieldset>
        <button className="btn-primary" disabled={membership.suspended}>
          Start case
        </button>
      </form>
    </OrgFrame>
  );
}

export default function NewOrgCasePage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={<PageLoader label="Loading your organisation…" />}>
      <NewCase searchParams={searchParams} />
    </Suspense>
  );
}
