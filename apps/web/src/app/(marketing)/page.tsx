import { Suspense } from "react";
import Link from "next/link";
import { StartApplicationLink } from "@/components/account-nav";
import { getActiveBrand } from "@/lib/brand-resolver";

export default async function LandingPage() {
  const { config } = await getActiveBrand();

  return (
    <>
      <section className="max-w-4xl mx-auto px-4 py-24 text-center">
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
          {config.heroHeadline}
        </h1>
        <p className="mt-4 text-lg text-[var(--color-muted-fg)]">
          {config.heroSubheadline}
        </p>
        <div className="mt-8 flex gap-3 justify-center">
          <Suspense
            fallback={
              <Link
                href="/sign-up"
                className="px-5 py-2.5 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium"
              >
                Start your application
              </Link>
            }
          >
            <StartApplicationLink className="px-5 py-2.5 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium" />
          </Suspense>
          <Link
            href="/how-it-works"
            className="px-5 py-2.5 rounded-md border border-[var(--color-primary)] font-medium"
          >
            How it works
          </Link>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 py-16 grid md:grid-cols-3 gap-6">
        {[
          {
            title: "Guided preparation",
            body: "Answer a few questions. We build the checklist for your case.",
          },
          {
            title: "Document review",
            body: "Optional human review catches issues before submission.",
          },
          {
            title: "Track every step",
            body: "See what's missing, what's done, and what's next.",
          },
        ].map((f) => (
          <div key={f.title} className="p-6 rounded-lg bg-[var(--color-muted)]">
            <h3 className="font-semibold">{f.title}</h3>
            <p className="mt-2 text-sm text-[var(--color-fg)]/70">{f.body}</p>
          </div>
        ))}
      </section>

      {config.features.showPricingTable && (
        <section className="max-w-4xl mx-auto px-4 py-16 text-center">
          <h2 className="text-2xl font-semibold">Simple pricing</h2>
          <p className="mt-2 text-[var(--color-muted-fg)]">
            Government fees are separate and paid through the official portal.
          </p>
          <Link
            href="/pricing"
            className="mt-6 inline-block px-5 py-2.5 rounded-md border border-[var(--color-primary)]"
          >
            View pricing
          </Link>
        </section>
      )}
    </>
  );
}