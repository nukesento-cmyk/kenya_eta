import { PageHeader } from "@/components/page-header";
import { CaseTable } from "@/components/case-table";

export default function OrgCasesPage() {
  const cases: Array<{ id: string; status: string; createdAt: string; serviceName?: string }> = [];
  return (
    <div>
      <PageHeader title="Organization cases" />
      <CaseTable rows={cases} />
    </div>
  );
}