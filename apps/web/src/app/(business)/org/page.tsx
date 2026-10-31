import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { FilePlus, FileUp } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ORG_STAGES } from "@/lib/org/stages";
import { getMembership, getMemberships, invitesForEmail } from "@/features/org/organizations";
import { listOrgCases, stageCounts } from "@/features/org/cases";
import { OrgFrame } from "@/components/org/org-frame";
import { OrgCaseList } from "@/components/org/org-case-list";
import { acceptInviteAction } from "./actions";
import { CreateOrgForm } from "@/components/org/create-org-form";
import { PageLoader } from "@/components/approval-loader";

type Params = { error?: string; done?: string };

function Notices({ params }: { params: Params }) {
  return (
    <>
      {params.error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {params.error}
        </p>
      )}
      {params.done && (
        <p role="status" className="rounded-lg bg-[var(--app-green-tint)] p-3 text-sm text-[var(--app-green-ink)]">
          {params.done}
        </p>
      )}
    </>
  );
}

/** Not in an organisation yet: join one you're invited to, or create one. */
async function Start({ email, params }: { email: string; params: Params }) {
  const invites = await invitesForEmail(email);
  return (
    <div className="max-w-2xl space-y-8">
      <header>
        <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">eTAhelp for business</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--color-muted-fg)]">
          Prepare Kenya eTA applications for your staff, clients or guests from one account. Each traveler checks and confirms
          their own details by email before you pay, and you track every case in one place.
        </p>
      </header>
      <Notices params={params} />

      {invites.length > 0 && (
        <section aria-labelledby="invites-title" className="app-card space-y-4 p-6">
          <h2 id="invites-title" className="font-semibold">
            You&apos;re invited
          </h2>
          <ul className="space-y-3">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  <strong>{i.organizationName}</strong>{" "}
                  <span className="text-[var(--color-muted-fg)]">as {i.role === "owner" ? "an owner" : "a member"}</span>
                </span>
                <form action={acceptInviteAction}>
                  <input type="hidden" name="inviteId" value={i.id} />
                  <button className="btn-primary w-full sm:w-auto">Join {i.organizationName}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <CreateOrgForm />
    </div>
  );
}

async function Overview({ searchParams }: { searchParams: Promise<Params> }) {
  await connection();
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const membership = await getMembership(user.id);
  if (!membership) return <Start email={user.email ?? ""} params={params} />;

  const [rows, mine] = await Promise.all([listOrgCases(membership.organizationId), getMemberships(user.id)]);
  // Invitations to other organisations (people can be in several).
  const otherInvites = await invitesForEmail(user.email ?? "", mine.map((m) => m.organizationId));
  const counts = stageCounts(rows);
  const needs = rows.filter((r) => ORG_STAGES[r.stage].needsAction);
  const stat = (label: string, value: number, href?: string) => (
    <div className="app-card p-4">
      <p className="text-sm text-[var(--color-muted-fg)]">{label}</p>
      <p className="mt-1 text-2xl font-semibold">
        {href && value > 0 ? (
          <Link href={href} className="hover:underline">
            {value}
          </Link>
        ) : (
          value
        )}
      </p>
    </div>
  );

  return (
    <OrgFrame membership={membership} params={params}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat("Need your action", needs.length, "/org/cases?view=action")}
        {stat("Waiting for travelers", counts.awaiting_traveler, "/org/cases?stage=awaiting_traveler")}
        {stat("With our team", counts.with_our_team, "/org/cases?stage=with_our_team")}
        {stat("Done", counts.done, "/org/cases?stage=done")}
      </div>

      {otherInvites.map((i) => (
        <form key={i.id} action={acceptInviteAction} className="app-card flex flex-col gap-3 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <input type="hidden" name="inviteId" value={i.id} />
          <span>
            You&apos;re invited to <strong>{i.organizationName}</strong> as {i.role === "owner" ? "an owner" : "a member"}.
          </span>
          <button className="btn-secondary">Join {i.organizationName}</button>
        </form>
      ))}

      {!membership.suspended && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/org/cases/new" className="btn-primary">
            <FilePlus aria-hidden="true" className="size-4" /> New case
          </Link>
          <Link href="/org/cases/import" className="btn-secondary">
            <FileUp aria-hidden="true" className="size-4" /> Import travelers (CSV)
          </Link>
        </div>
      )}

      <section aria-labelledby="needs-title" className="space-y-3">
        <h2 id="needs-title" className="font-semibold">
          Needs your action
        </h2>
        {rows.length === 0 ? (
          <p className="app-card p-6 text-sm text-[var(--color-muted-fg)]">
            No cases yet. Start one for a traveler, or import a list of travelers.
          </p>
        ) : needs.length === 0 ? (
          <p className="app-card p-6 text-sm text-[var(--color-muted-fg)]">Nothing right now.</p>
        ) : (
          <OrgCaseList rows={needs.slice(0, 15)} showHelp />
        )}
        {needs.length > 15 && (
          <Link href="/org/cases?view=action" className="text-sm text-[var(--color-primary)] underline">
            See all {needs.length}
          </Link>
        )}
      </section>
    </OrgFrame>
  );
}

export default function OrgOverviewPage({ searchParams }: { searchParams: Promise<Params> }) {
  return (
    <Suspense fallback={<PageLoader label="Loading your organisation…" />}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}
