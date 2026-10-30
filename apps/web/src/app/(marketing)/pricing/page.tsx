import type { Metadata } from "next";
import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";
import { ContentSection, PageIntro } from "@/components/content-section";
import { ServiceCards } from "@/components/service-cards";

export const metadata: Metadata = { title: "Pricing" };

export default function PricingPage() {
  const { config } = getActiveBrand();

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8">
      <PageIntro title="Pricing">
        One service fee per case, shown before you pay. The government eTA fee is separate and paid on the official
        portal.
      </PageIntro>

      <ContentSection
        id="individual"
        eyebrow="Individual applications"
        title="Choose the help you need"
        intro="Each case is one traveler's application. You can start with guidance only, or have our team check everything."
      >
        <ServiceCards config={config} />
      </ContentSection>

      <ContentSection
        id="family"
        eyebrow="Family applications"
        title="Travelling together"
        intro="Each traveler, including children, needs their own eTA, so each person has their own case and their own fee."
      >
        <div className="grid gap-6 md:grid-cols-2">
          <div className="app-card p-6">
            <h3 className="font-semibold">Straightforward family trips</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--color-muted-fg)]">
              Open a case for each traveler from the same account. Everyone&apos;s cases stay together under My
              Cases, so you can see at a glance what each person still needs.
            </p>
          </div>
          <div className="app-card p-6">
            <h3 className="font-semibold">Larger groups or unusual situations</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--color-muted-fg)]">
              Complex case coordination gives you extra help. Tell us about your trip before you start, so we can plan
              it with you.
            </p>
            <Link href="/contact" className="mt-4 inline-block text-sm font-medium text-[var(--color-primary)] hover:underline">
              Talk to us about your family&apos;s trip
            </Link>
          </div>
        </div>
      </ContentSection>

      <ContentSection
        id="business"
        eyebrow="Business & bulk applications"
        title="For companies, travel agents and tour operators"
        intro="Sending staff, clients or groups to Kenya? We can set up an arrangement that fits how you work."
      >
        <div className="app-card flex flex-col items-start justify-between gap-6 p-8 md:flex-row md:items-center">
          <ul className="space-y-2 text-sm leading-6 text-[var(--color-muted-fg)]">
            <li>Pricing for regular or larger volumes</li>
            <li>One point of contact for your team</li>
            <li>The same careful check on every traveler&apos;s application</li>
          </ul>
          <Link href="/contact" className="btn-primary shrink-0 px-6">
            Contact our team
          </Link>
        </div>
      </ContentSection>

      <ContentSection id="fees" eyebrow="Service fee explained" title="What you pay, and to whom">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--app-line)] p-6">
            <h3 className="font-semibold">Our service fee · paid to {config.displayName}</h3>
            <ul className="mt-4 space-y-2.5 text-sm leading-6 text-[var(--color-muted-fg)]">
              <li>Covers our help preparing and checking your application.</li>
              <li>Charged once per case, after your answers are complete.</li>
              <li>Paid through Paystack, by card or mobile money. We never see your card details.</li>
              <li>A receipt is always available on your case.</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-[var(--app-line)] p-6">
            <h3 className="font-semibold">Government eTA fee · paid to the Government of Kenya</h3>
            <ul className="mt-4 space-y-2.5 text-sm leading-6 text-[var(--color-muted-fg)]">
              <li>Set by the Government, and paid by card on the official portal when you submit.</li>
              <li>We never collect it, and can&apos;t refund it.</li>
              <li>Check the official portal for the current amount.</li>
            </ul>
          </div>
        </div>
        <p className="mt-8 text-sm text-[var(--color-muted-fg)]">
          Changed your mind? See our{" "}
          <Link href="/refunds" className="text-[var(--color-primary)] underline">Refund &amp; cancellation policy</Link>.{" "}
          {config.displayName} does not issue government authorization and cannot guarantee approval.
        </p>
      </ContentSection>
    </div>
  );
}
