/** Frame for one step of the case: eyebrow, title, description, content, actions. */
export function WorkflowSection({
  eyebrow,
  title,
  description,
  children,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby="workflow-section-title"
      className="animate-in fade-in-0 slide-in-from-bottom-2 duration-500 ease-out"
    >
      <header className="mb-6 space-y-1.5">
        {eyebrow && (
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[var(--color-muted-fg)]">{eyebrow}</p>
        )}
        <h1 id="workflow-section-title" className="font-serif text-3xl font-semibold tracking-tight">
          {title}
        </h1>
        {description && <p className="max-w-2xl text-sm leading-6 text-[var(--color-muted-fg)]">{description}</p>}
      </header>
      <div className="app-card p-6 sm:p-8">{children}</div>
      {actions && <div className="mt-6 flex flex-wrap items-center justify-between gap-3">{actions}</div>}
    </section>
  );
}
