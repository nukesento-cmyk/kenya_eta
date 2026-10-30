"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Signed-in menu on the right of the header: who you are, and where to go. */
export function AccountMenu({ email, staffLabel }: { email: string; staffLabel: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const initial = (email.trim()[0] ?? "?").toUpperCase();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "block rounded-xl px-3.5 py-2.5 text-sm transition-colors hover:bg-[var(--app-navy-tint)]";

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((o) => !o)}
        className="flex size-9 items-center justify-center rounded-full border border-[var(--app-line-strong)] text-sm font-medium transition-colors hover:bg-[var(--app-navy-tint)]"
      >
        <span aria-hidden="true">{initial}</span>
        <span className="sr-only">Account menu</span>
      </button>
      <div
        id="account-menu"
        className={`absolute right-0 top-full z-50 w-64 pt-3 transition-[opacity,transform,visibility] duration-200 ease-out ${
          open ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0"
        }`}
      >
        <div className="rounded-2xl border border-[var(--app-line)] bg-[var(--color-bg)] p-2 shadow-[0_24px_48px_-24px_rgb(15_23_42_/_0.28)]">
          <p className="truncate px-3.5 pb-2 pt-2 text-xs text-[var(--color-muted-fg)]">{email}</p>
          <Link href="/dashboard" className={item}>Overview</Link>
          <Link href="/account" className={item}>Settings</Link>
          {staffLabel && (
            <Link href="/admin" className={item}>
              Staff area <span className="text-[var(--color-muted-fg)]">· {staffLabel}</span>
            </Link>
          )}
          <form action="/sign-out" method="post" className="mt-1 border-t border-[var(--app-line)] pt-1">
            <button className={`${item} w-full text-left`}>Sign out</button>
          </form>
        </div>
      </div>
    </div>
  );
}
