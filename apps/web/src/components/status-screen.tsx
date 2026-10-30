import Link from "next/link";

/**
 * Shared look for "page not found", "something went wrong" and "no access"
 * screens. Works in server and client components (no hooks, no data).
 */
export function StatusScreen({
  eyebrow,
  title,
  children,
  actions,
  brand,
}: {
  eyebrow?: string;
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  /** Shown above the message on screens that have no header of their own. */
  brand?: { name: string; logoUrl: string };
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-16 text-center">
      {brand && (
        <Link href="/" className="mb-12 flex items-center gap-2.5">
          <img src={brand.logoUrl} alt="" className="h-8" />
          <span className="font-serif text-lg font-semibold tracking-tight">{brand.name}</span>
        </Link>
      )}
      <div className="max-w-lg">
        {eyebrow && (
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--color-muted-fg)]">{eyebrow}</p>
        )}
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        {children && <div className="mt-4 space-y-2 text-sm leading-6 text-[var(--color-muted-fg)]">{children}</div>}
        {actions && <div className="mt-8 flex flex-wrap items-center justify-center gap-3">{actions}</div>}
      </div>
    </div>
  );
}
