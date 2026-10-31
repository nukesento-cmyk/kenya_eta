"use client";

import { useEffect, useState } from "react";
import type { Post } from "@/lib/blog/schema";

export function TableOfContents({ headings }: { headings: Post["headings"] }) {
  const [active, setActive] = useState<string | null>(headings[0]?.id ?? null);

  useEffect(() => {
    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: [0, 1] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [headings]);

  return (
    <nav aria-label="On this page" className="text-sm">
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-muted-fg)]">
        On this page
      </p>
      <ol className="space-y-0.5 border-l border-[var(--app-line)]">
        {headings.map((h) => {
          const isActive = active === h.id;
          return (
            <li
              key={h.id}
              className={h.depth === 3 ? "pl-3" : ""}
              style={{ paddingLeft: h.depth === 3 ? 12 : 0 }}
            >
              <a
                href={`#${h.id}`}
                aria-current={isActive ? "true" : undefined}
                className={[
                  "-ml-px block border-l-2 py-1.5 pl-3 text-[13px] leading-snug transition-colors",
                  isActive
                    ? "border-[var(--color-accent)] font-medium text-[var(--color-fg)]"
                    : "border-transparent text-[var(--color-muted-fg)] hover:border-[var(--app-line-strong)] hover:text-[var(--color-fg)]",
                ].join(" ")}
              >
                {h.text}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}