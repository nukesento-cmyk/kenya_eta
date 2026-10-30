import type { Metadata } from "next";
import { DemoForm } from "./demo-form";

export const metadata: Metadata = { title: "Request a business demo" };

export default function BusinessDemoPage() {
  return (
    <div className="mx-auto grid max-w-5xl gap-12 px-4 py-16 sm:px-8 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <span className="rounded-full bg-[var(--app-green-tint)] px-3 py-1 text-xs font-medium text-[var(--app-green-ink)]">
          Early access
        </span>
        <h1 className="mt-5 font-serif text-4xl font-semibold tracking-tight">Request a business demo</h1>
        <p className="mt-4 leading-7 text-[var(--color-muted-fg)]">
          Business accounts are opening to a first group of agencies, schools, recruiters and companies. Tell us a little
          about your organisation and we&apos;ll arrange a conversation: no checkout, no commitment.
        </p>
        <ul className="mt-8 space-y-3 text-sm leading-6">
          <li>Every traveler&apos;s case in one place</li>
          <li>Roles for your team, instead of shared passwords</li>
          <li>One monthly invoice, at rates agreed for your volume</li>
        </ul>
      </div>
      <div>
        <h2 className="sr-only">Your details</h2>
        <DemoForm />
      </div>
    </div>
  );
}
