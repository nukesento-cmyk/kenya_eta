/** A titled section of a long public page, with an anchor the menus link to. */
export function ContentSection({
  id,
  eyebrow,
  title,
  intro,
  children,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 border-t border-[var(--app-line)] py-16 first:border-t-0">
      {eyebrow && <p className="text-sm font-medium text-[var(--color-primary)]">{eyebrow}</p>}
      <h2 id={`${id}-title`} className="mt-2 font-serif text-3xl font-semibold tracking-tight">
        {title}
      </h2>
      {intro && <p className="mt-3 max-w-2xl leading-7 text-[var(--color-muted-fg)]">{intro}</p>}
      <div className="mt-10">{children}</div>
    </section>
  );
}

/** Page title block shared by the long public pages. */
export function PageIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <header className="pb-6 pt-16">
      <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-[var(--color-muted-fg)]">{children}</p>
    </header>
  );
}
