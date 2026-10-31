import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getInviteByToken, getMembership } from "@/features/org/organizations";
import { acceptInviteAction } from "../../actions";
import { PageLoader } from "@/components/approval-loader";

async function Invite({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  await connection();
  const [{ token }, { error }, user] = await Promise.all([params, searchParams, requireUser()]);
  const invite = await getInviteByToken(token);
  const membership = await getMembership(user.id);
  const email = (user.email ?? "").toLowerCase();

  let body: React.ReactNode;
  if (!invite) {
    body = <p>This invitation link isn&apos;t valid. Ask the person who invited you for a new one.</p>;
  } else if (invite.acceptedAt) {
    body = (
      <p>
        This invitation has already been used. <Link href="/org" className="underline">Go to your organisation</Link>.
      </p>
    );
  } else if (invite.revokedAt || invite.expiresAt.getTime() < Date.now()) {
    body = <p>This invitation has expired or was withdrawn. Ask {invite.organizationName} to send a new one.</p>;
  } else if (invite.email !== email) {
    body = (
      <div className="space-y-4">
        <p>
          This invitation is for <strong>{invite.email}</strong>, but you&apos;re signed in as <strong>{email}</strong>. Sign
          out, then sign in (or create an account) with {invite.email} and open the link again.
        </p>
        <form action="/sign-out" method="post">
          <button className="btn-secondary">Sign out</button>
        </form>
      </div>
    );
  } else if (membership) {
    body = <p>You&apos;re already in {membership.name}. Leave it first (Business → Team) to join {invite.organizationName}.</p>;
  } else {
    body = (
      <form action={acceptInviteAction} className="space-y-4">
        <p>
          You&apos;ve been invited to join <strong>{invite.organizationName}</strong> as {invite.role === "owner" ? "an owner" : "a member"}, to
          prepare Kenya eTA applications together.
        </p>
        <input type="hidden" name="token" value={token} />
        <button className="btn-primary">Join {invite.organizationName}</button>
      </form>
    );
  }

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">Join an organisation</h1>
      {error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {error}
        </p>
      )}
      <div className="app-card p-6 text-sm leading-6">{body}</div>
    </div>
  );
}

export default function InvitePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ error?: string }> }) {
  return (
    <Suspense fallback={<PageLoader label="Loading your organisation…" />}>
      <Invite params={params} searchParams={searchParams} />
    </Suspense>
  );
}
