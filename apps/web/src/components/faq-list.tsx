import type { FaqItem } from "@/lib/faq";

/** Questions that open in place. Works without JavaScript. */
export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <div className="divide-y divide-[var(--app-line)] border-y border-[var(--app-line)]">
      {items.map((f) => (
        <details key={f.q} className="group py-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
            {f.q}
            <span
              aria-hidden="true"
              className="text-[var(--color-muted-fg)] transition-transform duration-300 group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <p className="mt-3 text-sm leading-6 text-[var(--color-muted-fg)]">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
