import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { profiles } from "@etahelp/db";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { deleteAccountAction } from "./actions";

async function Account({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await connection();
  const [{ error }, user] = await Promise.all([searchParams, requireUser()]);
  const [profile] = await db
    .select({
      email: profiles.email,
      fullName: profiles.fullName,
      termsVersion: profiles.termsVersion,
      termsAcceptedAt: profiles.termsAcceptedAt,
    })
    .from(profiles)
    .where(eq(profiles.id, user.id))
    .limit(1);

  return (
    <div className="max-w-2xl space-y-10">
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="space-y-2 text-sm">
        <h2 className="text-lg font-semibold">Your details</h2>
        <p>Name: {profile?.fullName ?? "—"}</p>
        <p>Email: {profile?.email ?? user.email}</p>
        <p className="text-[var(--color-muted-fg)]">
          {profile?.termsVersion
            ? `You accepted the Terms and Privacy Notice (version ${profile.termsVersion}) on ${profile.termsAcceptedAt?.toLocaleDateString("en-KE")}.`
            : "You haven't accepted the current Terms yet; you'll be asked when you next pay."}{" "}
          <Link href="/privacy">Privacy Notice</Link> · <Link href="/terms">Terms</Link>
        </p>
      </section>

      <section className="space-y-3 text-sm">
        <h2 className="text-lg font-semibold">Download my data</h2>
        <p>
          A file with everything we hold about you: your details, cases, answers,
          messages, payments, and links to download your documents (valid for 15
          minutes).
        </p>
        <a
          href="/api/account/export"
          className="inline-block px-4 py-2 rounded-md border border-[var(--color-primary)] font-medium no-underline"
        >
          Download my data
        </a>
      </section>

      <section className="space-y-3 text-sm">
        <h2 className="text-lg font-semibold">Delete my account</h2>
        <p>This permanently deletes:</p>
        <ul className="list-disc pl-5">
          <li>your uploaded documents and questionnaire answers;</li>
          <li>the messages on your cases;</li>
          <li>your name, email and sign-in.</li>
        </ul>
        <p>
          Unpaid cases are cancelled. We keep payment and refund records, with your
          name and email removed, because tax law requires it. If our team is still
          working on a paid case, finish or cancel it first.
        </p>
        <form action={deleteAccountAction} className="space-y-2">
          <label className="block">
            <span className="font-medium">Type DELETE to confirm</span>
            <input
              name="confirm"
              required
              autoComplete="off"
              pattern="DELETE"
              className="mt-1 w-full max-w-xs px-3 py-2 rounded-md border border-[var(--color-muted)] bg-white"
            />
          </label>
          <button className="px-4 py-2 rounded-md border border-red-300 text-red-700 font-medium">
            Delete my account
          </button>
        </form>
      </section>
    </div>
  );
}

export default function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div>
      <PageHeader title="Settings" description="Your details, your data and your account." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading…</p>}>
        <Account searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
