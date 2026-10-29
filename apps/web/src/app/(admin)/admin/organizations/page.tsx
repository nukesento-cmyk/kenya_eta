import { PageHeader } from "@/components/page-header";

export default function AdminOrganizationsPage() {
  return (
    <div>
      <PageHeader title="Organizations" description="Business customers and partners." />
      <p className="text-sm text-[var(--color-muted-fg)]">
        Organization list appears in Phase 5 once `organizations` table is live.
      </p>
    </div>
  );
}