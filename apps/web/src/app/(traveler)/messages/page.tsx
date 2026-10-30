import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { caseStatusLabel } from "@/lib/case-status";
import { PageHeader } from "@/components/page-header";
import { listInboxForUser } from "@/features/cases/inbox";
import { getEmailSettings } from "@/features/settings/emails";

async function Inbox() {
  await connection();
  const user = await requireUser();
  const rows = await listInboxForUser(user.id);
  const withMessages = rows.filter((r) => r.latest);

  if (withMessages.length === 0) {
    return (
      <div className="app-card p-10 text-center text-sm text-[var(--color-muted-fg)]">
        <MessageSquare aria-hidden="true" className="mx-auto mb-3 size-6" strokeWidth={1.5} />
        No messages yet. Open a case and use its Overview to ask our team anything.
      </div>
    );
  }

  return (
    <ul className="app-card divide-y divide-[var(--app-line)]">
      {withMessages.map((r) => (
        <li key={r.id}>
          <Link
            href={`/cases/${r.id}?step=overview`}
            className="flex flex-col gap-1 px-6 py-4 transition-colors hover:bg-[var(--app-navy-tint)] sm:flex-row sm:items-center sm:gap-6"
          >
            <div className="w-48 shrink-0">
              <p className="text-sm font-medium">Case {r.id.slice(0, 8)}</p>
              <p className="text-xs text-[var(--color-muted-fg)]">
                {r.serviceName ?? "Kenya eTA"} · {caseStatusLabel(r.status)}
              </p>
            </div>
            <p className="min-w-0 flex-1 truncate text-sm">
              <span className="text-[var(--color-muted-fg)]">
                {r.latest!.authorRole === "traveler" ? "You: " : r.latest!.kind === "correction_request" ? "Changes requested: " : "Our team: "}
              </span>
              {r.latest!.body}
            </p>
            <time className="shrink-0 text-xs text-[var(--color-muted-fg)]" dateTime={r.latest!.createdAt.toISOString()}>
              {r.latest!.createdAt.toLocaleDateString("en-KE", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" })}
            </time>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function MessagesPage() {
  const { support_email: supportEmail } = await getEmailSettings();
  return (
    <div className="space-y-8">
      <PageHeader title="Support & Messages" description="Conversations with our team about your cases." />
      <Suspense fallback={<p className="text-sm text-[var(--color-muted-fg)]">Loading messages…</p>}>
        <Inbox />
      </Suspense>
      <p className="text-sm text-[var(--color-muted-fg)]">
        Not about a specific case? Email{" "}
        <a href={`mailto:${supportEmail}`} className="text-[var(--color-primary)] underline">
          {supportEmail}
        </a>
        . See also <Link href="/help" className="underline">Help</Link>.
      </p>
    </div>
  );
}
