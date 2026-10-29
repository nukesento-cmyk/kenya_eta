import { PageHeader } from "@/components/page-header";

export default function OrgOverviewPage() {
  return (
    <div>
      <PageHeader
        title="Organization"
        description="Team workload, cases, and outstanding actions."
      />
      <div className="grid md:grid-cols-3 gap-4">
        {[
          { label: "Active cases", value: "0" },
          { label: "Team members", value: "1" },
          { label: "Plan", value: "Starter" },
        ].map((s) => (
          <div key={s.label} className="p-4 rounded-lg bg-[var(--color-muted)]">
            <p className="text-sm text-[var(--color-muted-fg)]">{s.label}</p>
            <p className="text-2xl font-semibold mt-1">{s.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}