// Shared layout for the sign-in, sign-up and password pages. Same pattern as
// the Contact page: serif heading and reassurance on the left, the form in an
// app-card on the right. On phones: heading, then the form, then reassurance.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Landmark, ShieldCheck, Trash } from "lucide-react";

export function AuthPage({
  title,
  intro,
  children,
  cardFooter,
  aside = <TrustPoints />,
}: {
  title: string;
  intro?: ReactNode;
  /** The form (or other content) shown in the card. */
  children: ReactNode;
  /** Shown under a divider at the bottom of the card, e.g. "New here? Create an account". */
  cardFooter?: ReactNode;
  /** Shown under the heading on wide screens and under the card on phones. */
  aside?: ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-5xl gap-x-16 gap-y-10 px-4 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1fr_1.15fr] lg:grid-rows-[auto_1fr]">
      <div className="lg:col-start-1 lg:row-start-1 lg:pt-6">
        <h1 className="font-serif text-4xl font-semibold tracking-tight">{title}</h1>
        {intro && <p className="mt-3 max-w-md leading-7 text-[var(--color-muted-fg)]">{intro}</p>}
      </div>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="app-card p-6 sm:p-8">
          {children}
          {cardFooter && (
            <p className="mt-6 border-t border-[var(--app-line)] pt-5 text-center text-sm text-[var(--color-muted-fg)]">
              {cardFooter}
            </p>
          )}
        </div>
      </div>

      {aside && <div className="lg:col-start-1 lg:row-start-2">{aside}</div>}
    </div>
  );
}

/** The same three promises shown under the home page hero. */
export function TrustPoints() {
  const icon = "mt-0.5 size-4 shrink-0 text-[var(--color-primary)]";
  return (
    <ul className="max-w-sm space-y-3 text-sm leading-6 text-[var(--color-muted-fg)]">
      <li className="flex items-start gap-2.5">
        <Landmark aria-hidden="true" className={icon} strokeWidth={1.75} />
        <span>
          <strong className="font-medium text-[var(--color-fg)]">Not a government website.</strong> We help you
          prepare; you submit on the official Kenya portal.
        </span>
      </li>
      <li className="flex items-start gap-2.5">
        <Trash aria-hidden="true" className={icon} strokeWidth={1.75} />
        Your passport is deleted 30 days after your case closes.
      </li>
      <li className="flex items-start gap-2.5">
        <ShieldCheck aria-hidden="true" className={icon} strokeWidth={1.75} />
        Pay only when your checklist is complete.
      </li>
    </ul>
  );
}

export function AuthField({
  label,
  hint,
  id,
  labelAction,
  ...input
}: { label: string; hint?: string; id: string; labelAction?: ReactNode } & ComponentProps<"input">) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {labelAction && <span className="text-sm">{labelAction}</span>}
      </div>
      <input id={id} aria-describedby={hintId} className="app-input mt-1.5" {...input} />
      {hint && (
        <p id={hintId} className="mt-1.5 text-xs text-[var(--color-muted-fg)]">
          {hint}
        </p>
      )}
    </div>
  );
}

export function AuthMessage({ error, message }: { error?: string; message?: string }) {
  if (!error && !message) return null;
  return (
    <div className="mb-5 space-y-3">
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-lg bg-[var(--app-green-tint)] p-3 text-sm text-[var(--app-green-ink)]">
          {message}
        </p>
      )}
    </div>
  );
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-[var(--color-primary)] underline underline-offset-4">
      {children}
    </Link>
  );
}
