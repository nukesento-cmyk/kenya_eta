import { PageHeader } from "@/components/page-header";

export default function OrgBillingPage() {
  return (
    <div>
      <PageHeader title="Billing" description="Plan, invoices, and payment method." />
      <div className="max-w-md p-4 rounded-md border border-[var(--color-muted)] text-sm">
        <p>Current plan: Starter (KES 0/month)</p>
        <p className="mt-2 text-[var(--color-muted-fg)]">
          Upgrade options appear here in Phase 5.
        </p>
      </div>
    </div>
  );
}