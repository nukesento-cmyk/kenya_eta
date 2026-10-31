import type { Metadata } from "next";
import Link from "next/link";
import { DemoForm } from "./demo-form";

export const metadata: Metadata = { title: "Request a business demo" };

export default function BusinessDemoPage() {
  return (
    <div className="mx-auto grid max-w-5xl gap-12 px-4 py-16 sm:px-8 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <h1 className="font-serif text-4xl font-semibold tracking-tight">Talk to us about a business account</h1>
        <p className="mt-4 leading-7 text-[var(--color-muted-fg)]">
          Agencies, schools, recruiters and companies can{" "}
          <Link href="/org" className="font-medium text-[var(--color-primary)] underline">
            create a business account
          </Link>{" "}
          straight away. If you&apos;d rather talk first, or expect larger volumes, tell us a little about your organisation
          and we&apos;ll arrange a conversation: no commitment.
        </p>
        <ul className="mt-8 space-y-3 text-sm leading-6">
          <li>Every traveler&apos;s case in one place</li>
          <li>Roles for your team, instead of shared passwords</li>
          <li>Each traveler confirms their own details before you pay</li>
          <li>Pay per case at the standard price; ask us about volume</li>
        </ul>
      </div>
      <div>
        <h2 className="sr-only">Your details</h2>
        <DemoForm />
      </div>
    </div>
  );
}
