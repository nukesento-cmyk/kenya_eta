import type { Metadata } from "next";
import Link from "next/link";
import { FAQ_GROUPS } from "@/lib/faq";
import { FaqList } from "@/components/faq-list";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description:
    "Straight answers about Kenya eTAs and eTAhelp: who needs an eTA, documents, fees, timing, refunds and what happens to your data.",
  alternates: { canonical: "/faq" },
};

// Lets search engines show the answers directly (schema.org FAQPage).
const structuredData = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_GROUPS.flatMap((g) =>
    g.items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  ),
}).replace(/</g, "\\u003c");

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
      <h1 className="font-serif text-4xl font-semibold tracking-tight">Frequently asked questions</h1>
      <p className="mt-3 text-[var(--color-muted-fg)]">
        Can&apos;t find your answer?{" "}
        <Link href="/contact" className="text-[var(--color-primary)] underline">
          Contact us
        </Link>
        .
      </p>

      <nav aria-label="Topics" className="mt-8 flex flex-wrap gap-2">
        {FAQ_GROUPS.map((g) => (
          <a
            key={g.id}
            href={`#${g.id}`}
            className="rounded-full border border-[var(--app-line-strong)] px-3.5 py-1.5 text-sm transition-colors hover:bg-[var(--app-navy-tint)]"
          >
            {g.title}
          </a>
        ))}
      </nav>

      {FAQ_GROUPS.map((g) => (
        <section key={g.id} id={g.id} aria-labelledby={`${g.id}-title`} className="mt-12 scroll-mt-24">
          <h2 id={`${g.id}-title`} className="mb-2 font-serif text-2xl font-semibold tracking-tight">
            {g.title}
          </h2>
          <FaqList items={g.items} />
        </section>
      ))}
    </div>
  );
}
