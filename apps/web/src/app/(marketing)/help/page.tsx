import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CircleQuestionMark, ExternalLink, Mail, ReceiptText } from "lucide-react";
import { POPULAR_FAQ } from "@/lib/faq";
import { FaqList } from "@/components/faq-list";

export const metadata: Metadata = {
  title: "Help",
  description:
    "Help with your Kenya eTA application on eTAhelp: how it works, fees, refunds, your documents and how to contact a person.",
  alternates: { canonical: "/help" },
};

const ROUTES = [
  { href: "/faq", icon: CircleQuestionMark, title: "All questions", note: "Answers about applying, fees and your data." },
  { href: "/how-it-works", icon: BookOpen, title: "How it works", note: "The steps from sign-up to the official portal." },
  { href: "/refunds", icon: ReceiptText, title: "Refund policy", note: "When you get your money back, and how." },
  { href: "/resources", icon: ExternalLink, title: "Official resources", note: "The government portal and immigration sites." },
  { href: "/contact", icon: Mail, title: "Contact us", note: "Write to our team. We reply by email." },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-8">
      <h1 className="font-serif text-4xl font-semibold tracking-tight">Help</h1>
      <p className="mt-3 text-[var(--color-muted-fg)]">
        About an existing case? Open it from My Cases and use <strong className="text-[var(--color-fg)]">Messages</strong>:
        that&apos;s the quickest way to reach the team working on it.
      </p>

      <ul className="mt-10 grid gap-4 sm:grid-cols-2">
        {ROUTES.map(({ href, icon: Icon, title, note }) => (
          <li key={href}>
            <Link
              href={href}
              className="app-card flex h-full items-start gap-4 p-5 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[var(--color-primary)]" strokeWidth={1.75} />
              <span>
                <span className="block font-medium">{title}</span>
                <span className="mt-1 block text-sm text-[var(--color-muted-fg)]">{note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <section id="assistance" aria-labelledby="assistance-title" className="mt-14 scroll-mt-28">
        <h2 id="assistance-title" className="font-serif text-2xl font-semibold tracking-tight">
          Application assistance
        </h2>
        <p className="mt-3 text-sm leading-6 text-[var(--color-muted-fg)]">Already started a case? Here&apos;s how to get help with it.</p>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          {[
            { term: "Stuck on a question", detail: "Each question explains what it needs. If you're still unsure, message us from your case and we'll explain." },
            { term: "A document won't upload", detail: "Check it's a PDF, JPG or PNG under 5 MB. A clear phone photo of the page works." },
            { term: "We asked for a change", detail: "Your case shows exactly what to fix. Make the change and resubmit; we'll check it again." },
            { term: "Ready to submit", detail: "Your case gives you step-by-step help for the official portal. Tell us once you've submitted." },
          ].map((t) => (
            <div key={t.term} className="rounded-2xl border border-[var(--app-line)] p-5">
              <dt className="font-medium">{t.term}</dt>
              <dd className="mt-1.5 text-sm leading-6 text-[var(--color-muted-fg)]">{t.detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm">
          <Link href="/cases" className="text-[var(--color-primary)] underline">Go to My Cases</Link>
        </p>
      </section>

      <section aria-labelledby="popular" className="mt-14">
        <h2 id="popular" className="mb-2 font-serif text-2xl font-semibold tracking-tight">
          Popular questions
        </h2>
        <FaqList items={POPULAR_FAQ} />
        <p className="mt-4 text-sm">
          <Link href="/faq" className="text-[var(--color-primary)] underline">
            See all questions
          </Link>
        </p>
      </section>
    </div>
  );
}
