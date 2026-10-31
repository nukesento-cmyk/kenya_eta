"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, X } from "lucide-react";
import { groupIsCurrent, NAV_GROUPS, NAV_LINKS } from "@/lib/site-nav";

/**
 * Phones and tablets: a "Menu" button that opens a drawer from the left.
 * Account actions (passed in as children) sit in their own block at the
 * top; each menu is an expandable section below. The drawer scrolls on its
 * own and the page behind it stays still.
 */
export function NavDrawer({ brand, children }: { brand: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  // The drawer is rendered into <body>: the header's blur effect would
  // otherwise trap a fixed-position drawer inside the header's own box.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Open on the section for the page you're on.
  const openDrawer = () => {
    setExpanded(NAV_GROUPS.find((g) => groupIsCurrent(g, pathname))?.id ?? null);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      // Keep Tab inside the drawer while it's open.
      if (e.key === "Tab" && panel.current) {
        const items = panel.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
        const visible = Array.from(items).filter((el) => !el.closest("[inert]"));
        const first = visible[0];
        const last = visible[visible.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const drawer = (
    <>
      <div
        aria-hidden="true"
        onClick={close}
        className={`fixed inset-0 z-50 bg-slate-900/25 backdrop-blur-[2px] transition-opacity duration-300 ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <div
        ref={panel}
        id="site-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        inert={!open}
        // invisible once closed (after the slide), so its links are truly gone
        // for keyboards, screen readers and tests, not just off-screen.
        className={`fixed inset-y-0 left-0 z-50 flex w-[22rem] max-w-[88vw] flex-col bg-[var(--color-bg)] shadow-2xl transition-[transform,visibility] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          open ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-6 pb-4 pt-5">
          {brand}
          <button
            ref={closeButton}
            type="button"
            onClick={close}
            className="rounded-full p-2 transition-colors hover:bg-[var(--app-navy-tint)]"
          >
            <X aria-hidden="true" className="size-5" strokeWidth={1.5} />
            <span className="sr-only">Close menu</span>
          </button>
        </div>

        {/* Scrolls by itself when the sections don't fit. */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-10">
          <div className="rounded-2xl bg-[var(--app-navy-tint)] p-4">{children}</div>

          <nav aria-label="Site" className="mt-6">
            <ul>
              {NAV_GROUPS.map((group) => {
                const isOpen = expanded === group.id;
                return (
                  <li key={group.id} className="border-b border-[var(--app-line)] last:border-b-0">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`drawer-${group.id}`}
                      onClick={() => setExpanded(isOpen ? null : group.id)}
                      className="flex w-full items-center justify-between px-2 py-4 text-left text-base font-medium"
                    >
                      {group.label}
                      <ChevronDown
                        aria-hidden="true"
                        strokeWidth={1.5}
                        className={`size-4 text-[var(--color-muted-fg)] transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                    <div
                      id={`drawer-${group.id}`}
                      inert={!isOpen}
                      className={`grid transition-[grid-template-rows] duration-300 ease-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                    >
                      <ul className="overflow-hidden">
                        {group.items.map((item) => (
                          <li key={item.href + item.label}>
                            <Link
                              href={item.href}
                              onClick={() => setOpen(false)}
                              className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--app-navy-tint)]"
                            >
                              <span className="block text-sm">{item.label}</span>
                              <span className="block text-xs leading-5 text-[var(--color-muted-fg)]">{item.description}</span>
                            </Link>
                          </li>
                        ))}
                        <li aria-hidden="true" className="h-3" />
                      </ul>
                    </div>
                  </li>
                );
              })}
              {NAV_LINKS.map((l) => (
                <li key={l.href} className="border-b border-[var(--app-line)] last:border-b-0">
                  <Link
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center px-2 py-4 text-base font-medium"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </>
  );

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={openDrawer}
        aria-expanded={open}
        aria-controls="site-drawer"
        className="group inline-flex items-center gap-2.5 rounded-full py-2 pl-1 pr-3 text-sm transition-colors hover:bg-[var(--app-navy-tint)]"
      >
        <span aria-hidden="true" className="flex w-5 flex-col gap-[5px]">
          <span className="h-px w-5 bg-current transition-all duration-300 group-hover:w-4" />
          <span className="h-px w-3.5 bg-current transition-all duration-300 group-hover:w-5" />
        </span>
        Menu
      </button>
      {mounted && createPortal(drawer, document.body)}
    </>
  );
}
