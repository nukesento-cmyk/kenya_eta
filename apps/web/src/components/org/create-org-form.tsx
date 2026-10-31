import Link from "next/link";
import { ORG_KINDS } from "@/lib/org/stages";
import { createOrganizationAction } from "@/app/(business)/org/actions";

/** Creating a business account (first one on /org, or another on /org/new). */
export function CreateOrgForm({ from }: { from?: "new" }) {
  return (
    <form action={createOrganizationAction} className="app-card space-y-5 p-6">
      {from && <input type="hidden" name="from" value={from} />}
      <div>
        <h2 className="font-semibold">Create a business account</h2>
        <p className="mt-1 text-sm text-[var(--color-muted-fg)]">You&apos;ll be its owner, and can invite your team next.</p>
      </div>
      <div>
        <label htmlFor="org-name" className="text-sm font-medium">
          Organisation name
        </label>
        <input id="org-name" name="name" required minLength={2} maxLength={120} autoComplete="organization" className="app-input mt-1.5" />
      </div>
      <div>
        <label htmlFor="org-kind" className="text-sm font-medium">
          What kind of organisation is it?
        </label>
        <select id="org-kind" name="kind" required defaultValue="" className="app-input mt-1.5">
          <option value="" disabled>
            Choose one
          </option>
          {Object.entries(ORG_KINDS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <p className="text-xs leading-5 text-[var(--color-muted-fg)]">
        Each case is paid for separately, at the standard price, when the traveler has confirmed. We&apos;re a private
        assistance service, not the Government of Kenya; travelers still submit on the official portal. By creating
        the account you accept the{" "}
        <Link href="/terms#business" className="underline">
          business account terms
        </Link>{" "}
        for your organisation.
      </p>
      <button className="btn-primary">Create business account</button>
    </form>
  );
}
