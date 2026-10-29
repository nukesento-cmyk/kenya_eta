import Link from "next/link";
import { Globe } from "lucide-react";

// Shared look for every side navigation (traveler, case, staff, business):
// white panel with no dividing line, brand at the top, rounded items,
// and the same footer with a way back to the public website.

export const SIDE_NAV_WIDTH = "lg:w-64";

/** Classes for the <aside> panel. Phones get a slide-in drawer. */
export function sideNavPanelClass(open: boolean) {
  return `fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-[var(--color-bg)] p-6 shadow-xl transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:z-auto lg:h-screen ${SIDE_NAV_WIDTH} lg:shrink-0 lg:translate-x-0 lg:shadow-none ${
    open ? "translate-x-0" : "-translate-x-full"
  } print:hidden`;
}

/** For areas used on large screens only (staff, business): always visible. */
export const SIDE_NAV_STATIC_PANEL =
  "sticky top-0 flex h-screen w-64 shrink-0 flex-col overflow-y-auto bg-[var(--color-bg)] p-6 print:hidden";

/** Classes for one menu item. */
export function sideNavItemClass(active: boolean) {
  return `flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors duration-200 ${
    active
      ? "bg-[var(--app-navy-tint)] font-medium text-[var(--color-primary)]"
      : "text-[var(--color-fg)] hover:bg-[var(--app-navy-tint)]"
  }`;
}

export const SIDE_NAV_ICON = "size-4 shrink-0 opacity-80";

/** Logo and name, with an optional pill beside them (e.g. the staff role). */
export function SideNavBrand({
  href,
  logoUrl,
  name,
  badge,
  onClick,
}: {
  href: string;
  logoUrl: string;
  name: string;
  badge?: string;
  onClick?: () => void;
}) {
  return (
    <Link href={href} onClick={onClick} className="mb-8 flex items-center gap-2.5">
      <img src={logoUrl} alt="" className="h-8" />
      <span className="font-serif text-lg font-semibold tracking-tight">{name}</span>
      {badge && (
        <span className="ml-auto rounded-full bg-[var(--app-navy-tint)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-primary)]">
          {badge}
        </span>
      )}
    </Link>
  );
}

/** Bottom of every side navigation: back to the website, who's signed in, sign out. */
export function SideNavFooter({ email }: { email?: string }) {
  return (
    <div className="mt-8 space-y-3 pt-4">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-[var(--color-muted-fg)] transition-colors hover:text-[var(--color-fg)]"
      >
        <Globe aria-hidden="true" className="size-4" strokeWidth={1.75} />
        Back to website
      </Link>
      {email && <p className="break-all text-xs text-[var(--color-muted-fg)]">{email}</p>}
      <form action="/sign-out" method="post">
        <button className="text-xs text-[var(--color-muted-fg)] underline-offset-2 hover:underline">Sign out</button>
      </form>
    </div>
  );
}
