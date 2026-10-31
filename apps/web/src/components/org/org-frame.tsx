import Link from "next/link";
import { Building } from "lucide-react";
import { getMemberships, type Membership } from "@/features/org/organizations";
import { switchOrganizationAction } from "@/app/(business)/org/actions";
import { OrgTabs } from "./org-tabs";

/** Top of every organisation page: name, the viewer's role, a switcher for people in several, notices, tabs. */
export async function OrgFrame({
  membership,
  params,
  children,
}: {
  membership: Membership;
  params?: { error?: string; done?: string };
  children: React.ReactNode;
}) {
  const all = await getMemberships(membership.userId);
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="flex items-center gap-2 text-xs uppercase tracking-wider text-[var(--color-muted-fg)]">
            <Building aria-hidden="true" className="size-3.5" /> Business · {membership.role === "owner" ? "Owner" : "Member"}
          </p>
          <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">{membership.name}</h1>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          {all.length > 1 && (
            <form action={switchOrganizationAction} className="flex items-center gap-2">
              <label htmlFor="switch-org" className="sr-only">
                Organisation
              </label>
              <select id="switch-org" name="organizationId" defaultValue={membership.organizationId} className="app-input sm:!min-h-9 sm:w-56">
                {all.map((o) => (
                  <option key={o.organizationId} value={o.organizationId}>
                    {o.name}
                  </option>
                ))}
              </select>
              <button className="btn-secondary sm:!min-h-9">Switch</button>
            </form>
          )}
          <Link href="/org/new" className="text-xs text-[var(--color-muted-fg)] underline">
            Create another organisation
          </Link>
        </div>
      </header>
      <OrgTabs />
      {membership.suspended && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Your organisation&apos;s account is paused by our team. You can see your cases, but can&apos;t start, import or pay
          for new ones, or invite people. Contact us to restore it.
        </p>
      )}
      {params?.error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {params.error}
        </p>
      )}
      {params?.done && (
        <p role="status" className="rounded-lg bg-[var(--app-green-tint)] p-3 text-sm text-[var(--app-green-ink)]">
          {params.done}
        </p>
      )}
      {children}
    </div>
  );
}
