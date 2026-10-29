import { PageHeader } from "@/components/page-header";
import { db } from "@/lib/db";
import { brands } from "@etahelp/db";

export default async function AdminBrandsPage() {
  const rows = await db.select().from(brands);
  return (
    <div>
      <PageHeader title="Brands" description="Active brand configurations." />
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left border-b border-[var(--color-muted)]">
            <th className="py-2">Slug</th>
            <th className="py-2">Name</th>
            <th className="py-2">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-[var(--color-muted)] last:border-0">
              <td className="py-3 font-mono text-xs">{r.slug}</td>
              <td className="py-3">{r.name}</td>
              <td className="py-3">{r.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}