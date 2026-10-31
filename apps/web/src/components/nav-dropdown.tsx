"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { groupIsCurrent, type NavGroup } from "@/lib/site-nav";

/**
 * One header menu. Opens on hover (with a short grace period so the pointer
 * can travel into it), on click, or from the keyboard (Enter, Space, ↓).
 * Escape or leaving it closes it.
 */
export function NavDropdown({ group, align = "left" }: { group: NavGroup; align?: "left" | "right" }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const panelId = useId();
  const current = groupIsCurrent(group, pathname);

  const show = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hideSoon = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 140);
  };

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const focusItem = (index: number) => {
    const links = root.current?.querySelectorAll<HTMLAnchorElement>("[data-nav-item]");
    if (!links?.length) return;
    links[(index + links.length) % links.length].focus();
  };

  return (
    <div
      ref={root}
      className="relative"
      onPointerEnter={(e) => e.pointerType === "mouse" && show()}
      onPointerLeave={(e) => e.pointerType === "mouse" && hideSoon()}
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          button.current?.focus();
        }
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            requestAnimationFrame(() => focusItem(0));
          }
        }}
        className={`group inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-sm transition-colors duration-200 hover:text-[var(--color-fg)] ${
          open || current ? "text-[var(--color-fg)]" : "text-[color-mix(in_srgb,var(--color-fg)_72%,transparent)]"
        }`}
      >
        <span className={current ? "font-medium" : ""}>{group.label}</span>
        <ChevronDown
          aria-hidden="true"
          strokeWidth={1.75}
          className={`size-3.5 opacity-60 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {/* pt-3 is an invisible bridge, so moving the pointer down doesn't close it. */}
      <div
        id={panelId}
        className={`absolute top-full z-50 w-[22rem] pt-3 transition-[opacity,transform,visibility] duration-200 ease-out ${
          align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left"
        } ${open ? "visible translate-y-0 scale-100 opacity-100" : "invisible -translate-y-1 scale-[0.98] opacity-0"}`}
      >
        <ul
          className="rounded-2xl border border-[var(--app-line)] bg-[color-mix(in_srgb,var(--color-bg)_94%,transparent)] p-2 shadow-[0_24px_48px_-24px_rgb(15_23_42_/_0.28)] backdrop-blur-xl"
          onKeyDown={(e) => {
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            const links = Array.from(root.current?.querySelectorAll("[data-nav-item]") ?? []);
            const i = links.indexOf(document.activeElement as Element);
            focusItem(i + (e.key === "ArrowDown" ? 1 : -1));
          }}
        >
          {group.items.map((item) => (
            <li key={item.href + item.label}>
              <Link
                href={item.href}
                data-nav-item
                onClick={() => setOpen(false)}
                className="block rounded-xl px-4 py-3 transition-colors duration-150 hover:bg-[var(--app-navy-tint)] focus-visible:bg-[var(--app-navy-tint)] focus-visible:outline-none"
              >
                <span className="block text-sm font-medium">{item.label}</span>
                <span className="mt-0.5 block text-xs leading-5 text-[var(--color-muted-fg)]">{item.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** A plain header link (no dropdown), styled like the menu buttons. */
export function NavLink({ href, label }: { href: string; label: string }) {
  const pathname = usePathname();
  const current = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`inline-flex items-center rounded-full px-3.5 py-2 text-sm transition-colors duration-200 hover:text-[var(--color-fg)] ${
        current ? "font-medium text-[var(--color-fg)]" : "text-[color-mix(in_srgb,var(--color-fg)_72%,transparent)]"
      }`}
    >
      {label}
    </Link>
  );
}
