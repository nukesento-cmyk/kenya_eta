"use client";

import { Suspense, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { AppSidebar } from "./app-sidebar";
import { sideNavPanelClass } from "./side-nav";

type SidebarProps = Omit<React.ComponentProps<typeof AppSidebar>, "onNavigate">;

/**
 * Traveler area frame: the main navigation on the left (a drawer on phones).
 * Inside a case the case workspace brings its own section navigation, so the
 * main navigation steps aside.
 */
export function AppShell({ sidebar, children }: { sidebar: SidebarProps; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (/^\/cases\/[0-9a-f-]{36}\/?$/.test(pathname)) return <>{children}</>;

  return (
    <div className="min-h-screen bg-[color-mix(in_srgb,var(--color-primary)_2%,var(--color-bg))] lg:flex">
      <div className="sticky top-0 z-30 flex items-center justify-between bg-[var(--color-bg)]/90 px-4 py-3 shadow-sm backdrop-blur lg:hidden print:hidden">
        <span className="font-serif font-semibold">{sidebar.brandName}</span>
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
          <Menu aria-hidden="true" className="size-5" />
        </button>
      </div>
      <div
        className={`fixed inset-0 z-40 bg-slate-900/30 transition-opacity duration-300 lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <aside className={sideNavPanelClass(open)}>
        <button type="button" onClick={() => setOpen(false)} className="mb-4 self-start lg:hidden" aria-label="Close menu">
          <X aria-hidden="true" className="size-5" />
        </button>
        <Suspense>
          <AppSidebar {...sidebar} onNavigate={() => setOpen(false)} />
        </Suspense>
      </aside>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-8 lg:py-12">{children}</main>
    </div>
  );
}
