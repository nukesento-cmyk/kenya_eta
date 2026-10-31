"use client";

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";

export function ShareRow({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* no-op */
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url: window.location.href });
      } catch {
        /* cancelled */
      }
    } else {
      void copy();
    }
  }

  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={share}
        className="inline-flex items-center gap-1 rounded-full px-2 py-1 transition-colors hover:bg-[var(--app-line)] hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]"
      >
        <Share2 aria-hidden="true" className="size-3.5" />
        Share
      </button>
      <button
        type="button"
        onClick={copy}
        className="inline-flex items-center gap-1 rounded-full px-2 py-1 transition-colors hover:bg-[var(--app-line)] hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]"
      >
        {copied ? (
          <Check aria-hidden="true" className="size-3.5 text-emerald-500" />
        ) : (
          <Link2 aria-hidden="true" className="size-3.5" />
        )}
        {copied ? "Copied" : "Copy link"}
      </button>
    </span>
  );
}