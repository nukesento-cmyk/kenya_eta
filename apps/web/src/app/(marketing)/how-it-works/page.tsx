import type { Metadata } from "next";
import Link from "next/link";
import { ContentSection, PageIntro } from "@/components/content-section";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How eTAhelp works: create an account, answer questions built for your trip, upload documents, have them checked, then submit your Kenya eTA on the official portal.",
  alternates: { canonical: "/how-it-works" },
};

const PROCESS = [
  { who: "You", title: "Create an account", body: "Sign up with your email. Your case is saved as you go." },
  { who: "You", title: "Prepare your application", body: "Answer questions that adapt to your trip, and upload your documents." },
  { who: "Us", title: "Check it", body: "Every answer is checked automatically. With a reviewed service, our team checks your answers against your documents too." },
  { who: "You", title: "Pay our service fee", body: "Once your answers are complete, pay through Paystack's secure checkout." },
  { who: "You", title: "Submit on the official portal", body: "Follow our step-by-step guide. You pay the government eTA fee there, by card." },
  { who: "Government", title: "Decision", body: "The Government of Kenya reviews your application and sends you its decision. Only it can issue an eTA." },
];

const ALWAYS = [
  { name: "Passport photo page", note: "A clear scan or photo. Your passport must be valid for at least 6 months after you arrive, with a blank page." },
  { name: "Passport-style photo", note: "A recent photo of your face against a plain, light background. A clear selfie is fine." },
  { name: "Return or onward travel booking", note: "Your ticket or booking out of Kenya." },
];
const SOMETIMES = [
  { name: "Accommodation booking", note: "If you're staying in a hotel, lodge or rental." },
  { name: "Invitation letter", note: "For business visits (from the company) or family visits (from your host)." },
  { name: "Your host's ID or passport", note: "If you're visiting family." },
  { name: "Company registration certificate", note: "Optional, for business visits." },
];

const STAGES = [
  { status: "Draft", body: "You're answering questions and uploading documents. Change anything, any time." },
  { status: "Awaiting payment", body: "Everything is complete and checked. Pay our fee to continue." },
  { status: "In progress / Under review", body: "We're preparing or checking your case." },
  { status: "Changes requested", body: "We've asked you to fix something. We email you, and the case shows exactly what to change." },
  { status: "Ready for the official portal", body: "Your answers are ready. Follow our guide to submit them yourself." },
  { status: "Submitted on the portal", body: "You've told us you've submitted. The Government now handles your application." },
  { status: "Completed", body: "Our work is done. Your documents are deleted 30 days later." },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-8">
      <PageIntro title="How it works">
        We help you prepare a complete, correct application. You submit it yourself on the official portal, and the
        Government of Kenya decides.
      </PageIntro>

      <ContentSection
        id="process"
        eyebrow="The Kenya eTA process"
        title="Where we help, and where the Government takes over"
        intro="Most of the work happens before you reach the official form. That's where mistakes are easiest to fix."
      >
        <ol className="space-y-px overflow-hidden rounded-2xl border border-[var(--app-line)]">
          {PROCESS.map((s, i) => (
            <li key={s.title} className="flex gap-5 bg-[var(--color-bg)] p-5 sm:p-6 [&+&]:border-t [&+&]:border-[var(--app-line)]">
              <span className="font-serif text-2xl font-semibold text-[var(--color-primary)]">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--color-muted-fg)]">{s.who}</p>
                <h3 className="mt-1 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm leading-6 text-[var(--color-muted-fg)]">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </ContentSection>

      <ContentSection
        id="documents"
        eyebrow="Required documents"
        title="What to have ready"
        intro="Your case asks only for what applies to your trip. Documents can be PDF, JPG or PNG; the photo JPG or PNG."
      >
        <div className="grid gap-6 md:grid-cols-2">
          {[
            { title: "Every traveler", list: ALWAYS },
            { title: "Depending on your trip", list: SOMETIMES },
          ].map((group) => (
            <div key={group.title} className="app-card p-6">
              <h3 className="font-semibold">{group.title}</h3>
              <ul className="mt-4 space-y-4">
                {group.list.map((d) => (
                  <li key={d.name}>
                    <p className="text-sm font-medium">{d.name}</p>
                    <p className="mt-0.5 text-sm leading-6 text-[var(--color-muted-fg)]">{d.note}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </ContentSection>

      <ContentSection
        id="stages"
        eyebrow="Application stages"
        title="Every step of your case"
        intro="Your case page always shows where you are, and we email you at each important step."
      >
        <ol className="relative space-y-6 border-l border-[var(--app-line-strong)] pl-8">
          {STAGES.map((s) => (
            <li key={s.status} className="relative">
              <span aria-hidden="true" className="absolute -left-[2.3rem] top-1.5 size-2.5 rounded-full border-2 border-[var(--color-primary)] bg-[var(--color-bg)]" />
              <h3 className="font-semibold">{s.status}</h3>
              <p className="mt-1 text-sm leading-6 text-[var(--color-muted-fg)]">{s.body}</p>
            </li>
          ))}
        </ol>
      </ContentSection>

      <ContentSection id="timelines" eyebrow="Processing timelines" title="How long it takes, and who decides">
        <dl className="grid gap-6 md:grid-cols-3">
          {[
            { term: "Preparing", detail: "Up to you. Most of it can be done in one sitting, and you can stop and continue whenever you like." },
            { term: "Our check", detail: "Starts once you've paid. If anything needs fixing we ask you straight away, by email and on your case." },
            { term: "The Government's decision", detail: "Set by the Government of Kenya, not by us. Check the official portal for current guidance, and apply as early as you can." },
          ].map((t) => (
            <div key={t.term} className="rounded-2xl border border-[var(--app-line)] p-6">
              <dt className="font-semibold">{t.term}</dt>
              <dd className="mt-2 text-sm leading-6 text-[var(--color-muted-fg)]">{t.detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-sm">
          <Link href="/resources" className="text-[var(--color-primary)] underline">Official resources</Link>
          <span className="text-[var(--color-muted-fg)]"> · the government sites for current rules and fees</span>
        </p>
      </ContentSection>
    </div>
  );
}
