import { LEGAL_STATUS, LEGAL_VERSION } from "@/lib/legal";

/** Shared frame for /terms and /privacy: title, version, draft notice. */
export function LegalPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <article className="max-w-3xl mx-auto px-4 py-16 space-y-6 text-sm leading-6 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-10 [&_table]:w-full [&_th]:text-left [&_th]:py-2 [&_td]:py-2 [&_td]:pr-3 [&_td]:align-top [&_tr]:border-b [&_tr]:border-[var(--color-muted)] [&_ul]:list-disc [&_ul]:pl-5 [&_a]:underline">
      <header>
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="mt-2 text-[var(--color-muted-fg)]">Version {LEGAL_VERSION}</p>
        {LEGAL_STATUS === "draft" && (
          <p
            role="note"
            className="mt-4 p-3 rounded-md border border-amber-400 bg-amber-50"
          >
            Draft under legal review. Wording may change before launch.
          </p>
        )}
      </header>
      {children}
    </article>
  );
}
