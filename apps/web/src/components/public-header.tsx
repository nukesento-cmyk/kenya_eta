import { Suspense } from "react";
import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";
import { NAV_LEFT, NAV_LINKS, NAV_RIGHT } from "@/lib/site-nav";
import { AccountNav, AccountNavFallback, DrawerAccount } from "./account-nav";
import { NavDrawer } from "./nav-drawer";
import { NavDropdown, NavLink } from "./nav-dropdown";

/**
 * Three balanced zones: menus on the left, the logo in the middle, menus and
 * account actions on the right. The two outer columns always get exactly the
 * same width (minmax(0, 1fr)), so the logo stays centred whatever is beside it.
 * Below the lg breakpoint the left menus become a "Menu" drawer.
 */
export function PublicHeader() {
  const { config } = getActiveBrand();

  const logo = (withTagline: boolean) => (
    <Link href="/" className="group flex flex-col items-center text-center">
      <span className="flex items-center gap-2.5">
        <img src={config.logoUrl} alt="" className="h-7 sm:h-8" />
        <span className="font-serif text-lg font-semibold tracking-tight sm:text-xl">{config.displayName}</span>
      </span>
      {withTagline && (
        <span className="mt-0.5 hidden text-[0.625rem] font-medium uppercase tracking-[0.24em] text-[var(--color-muted-fg)] transition-colors group-hover:text-[var(--color-fg)] sm:block">
          {config.tagline}
        </span>
      )}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 bg-[color-mix(in_srgb,var(--color-bg)_86%,transparent)] backdrop-blur-xl backdrop-saturate-150 print:hidden">
      <div className="mx-auto grid h-[4.5rem] max-w-7xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-4 sm:gap-4 sm:h-20 sm:px-8">
        {/* Left */}
        <div className="flex items-center justify-self-start">
          <div className="lg:hidden">
            <NavDrawer brand={logo(false)}>
              <Suspense fallback={<div className="h-24" />}>
                <DrawerAccount />
              </Suspense>
            </NavDrawer>
          </div>
          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {NAV_LEFT.map((g) => (
              <NavDropdown key={g.id} group={g} />
            ))}
            {NAV_LINKS.map((l) => (
              <NavLink key={l.href} {...l} />
            ))}
          </nav>
        </div>

        {/* Centre */}
        {logo(true)}

        {/* Right */}
        <div className="flex items-center justify-self-end gap-2">
          <nav aria-label="Support" className="hidden items-center gap-1 lg:flex">
            {NAV_RIGHT.map((g) => (
              <NavDropdown key={g.id} group={g} align="right" />
            ))}
          </nav>
          <span aria-hidden="true" className="mx-2 hidden h-5 w-px bg-[var(--app-line-strong)] lg:block" />
          <nav aria-label="Account" className="flex items-center gap-1.5">
            <Suspense fallback={<AccountNavFallback />}>
              <AccountNav />
            </Suspense>
          </nav>
        </div>
      </div>
    </header>
  );
}
