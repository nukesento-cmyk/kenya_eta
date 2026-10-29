import { PageHeader } from "@/components/page-header";

export default function OrgTeamPage() {
  return (
    <div>
      <PageHeader title="Team" description="Members, roles, and invitations." />
      <p className="text-sm text-[var(--color-muted-fg)]">
        Team management is wired in Phase 5 once organization_members is live.
      </p>
    </div>
  );
}