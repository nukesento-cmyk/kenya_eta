import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";

const LINKS = [
  { href: "/help", label: "Help" },
  { href: "/help#contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/resources", label: "Official Resources" },
];

/** One footer for every screen: public pages, sign-in, traveler and staff areas. */
export function SharedAppFooter() {
  const { config } = getActiveBrand();
  return (
    <footer className="border-t border-[var(--app-line)] bg-[var(--color-bg)] print:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <nav aria-label="Footer">
          <ul className="flex flex-wrap items-center gap-x-1 gap-y-2 text-[var(--color-muted-fg)]">
            {LINKS.map((l, i) => (
              <li key={l.href} className="flex items-center gap-x-1">
                {i > 0 && <span aria-hidden="true" className="px-1 text-[var(--app-line-strong)]">·</span>}
                <Link href={l.href} className="transition-colors hover:text-[var(--color-fg)]">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="max-w-md text-xs leading-5 text-[var(--color-muted-fg)]">
          © {config.legalEntity}. A private assistance service, not the Government of Kenya.
          eTAs are issued only on the official portal.
        </p>
      </div>
    </footer>
  );
}
