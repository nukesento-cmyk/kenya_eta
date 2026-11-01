"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BrandMark } from "./brand-mark";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { StaffNav, type StaffNavIcon } from "./staff-nav";
import { SideNavBrand, SideNavFooter, sideNavPanelClass } from "./side-nav";

/**
 * Staff area frame. Large screens: the menu sits on the left. Phones and
 * tablets: a top bar with the logo, your role and a menu button that slides
 * the same menu in as a drawer.
 */
export function StaffShell({
  brand,
  role,
  email,
  items,
  children,
}: {
  brand: { name: string; logoUrl: string | null };
  role: string;
  email: string;
  items: { href: string; label: string; icon: StaffNavIcon }[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="min-h-screen bg-[color-mix(in_srgb,var(--color-primary)_2%,var(--color-bg))] lg:flex">
      <div className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-[color-mix(in_srgb,var(--color-bg)_90%,transparent)] px-4 py-3 shadow-sm backdrop-blur lg:hidden print:hidden">
        <Link href="/admin" className="flex min-w-0 items-center gap-2">
          <BrandMark logoUrl={brand.logoUrl} name={brand.name} imageClassName="h-7" textClassName="truncate font-serif font-semibold" />
          <span className="shrink-0 rounded-full bg-[var(--app-navy-tint)] px-2 py-0.5 text-xs font-medium text-[var(--color-primary)]">
            {role}
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="staff-menu"
          className="rounded-lg p-2 transition-colors hover:bg-[var(--app-navy-tint)]"
        >
          <Menu aria-hidden="true" className="size-5" />
          <span className="sr-only">Open staff menu</span>
        </button>
      </div>

      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside id="staff-menu" className={sideNavPanelClass(open)}>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="mb-4 self-start rounded-lg p-1 lg:hidden"
        >
          <X aria-hidden="true" className="size-5" />
          <span className="sr-only">Close staff menu</span>
        </button>
        <SideNavBrand href="/admin" logoUrl={brand.logoUrl} name={brand.name} badge={role} />
        <StaffNav items={items} own={{ href: "/dashboard", label: "My own cases" }} />
        <SideNavFooter email={email} />
      </aside>

      {/* min-w-0 lets wide tables scroll inside the page instead of stretching it. */}
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:p-8">{children}</main>
    </div>
  );
}
