import { PageHeader } from "@/components/page-header";

export default async function DocumentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div>
      <PageHeader
        title="Documents"
        description="Upload the files this case requires."
      />
      <p className="text-sm text-[var(--color-muted-fg)]">
        Requirement-driven uploads appear here once the requirements renderer
        is wired to real case data (Phase 3).
      </p>
    </div>
  );
}