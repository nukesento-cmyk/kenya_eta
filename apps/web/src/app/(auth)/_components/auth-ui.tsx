// Shared building blocks for the sign-in, sign-up and password pages, so they
// all use the site's own design classes (app-card, app-input, btn-primary)
// and the brand colours set in app/layout.tsx.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div>
      <div className="app-card p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-[var(--color-muted-fg)]">{subtitle}</p>}
        {children}
      </div>
      {footer && <div className="mt-6 text-center text-sm text-[var(--color-muted-fg)]">{footer}</div>}
    </div>
  );
}

export function AuthField({
  label,
  hint,
  id,
  ...input
}: { label: string; hint?: string; id: string } & ComponentProps<"input">) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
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
    <>
      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-5 rounded-lg bg-[var(--app-green-tint)] p-3 text-sm text-[var(--app-green-ink)]">
          {message}
        </p>
      )}
    </>
  );
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-[var(--color-primary)] underline underline-offset-4">
      {children}
    </Link>
  );
}
