import { requireUser } from "@/lib/auth";
import { DashboardSidebar } from "@/components/dashboard-sidebar";

const NAV = [
  { href: "/org", label: "Overview" },
  { href: "/org/cases", label: "Cases" },
  { href: "/org/team", label: "Team" },
  { href: "/org/billing", label: "Billing" },
];

export default async function BusinessLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  return (
    <div className="flex min-h-screen">
      <DashboardSidebar email={user.email ?? ""} />
      <main className="flex-1 p-8 max-w-6xl">{children}</main>
    </div>
  );
}