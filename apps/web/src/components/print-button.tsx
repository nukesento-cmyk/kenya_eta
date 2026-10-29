"use client";

export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="px-4 py-2 rounded-md border border-[var(--color-muted)] text-sm font-medium print:hidden"
    >
      {label}
    </button>
  );
}
