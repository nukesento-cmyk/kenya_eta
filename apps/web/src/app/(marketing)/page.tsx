import type { Metadata } from "next";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Landmark, ScrollText, ShieldCheck, Trash } from "lucide-react";
import { StartApplicationLink } from "@/components/account-nav";
import { ServiceCards } from "@/components/service-cards";
import { HeroScene } from "@/components/home/hero-scene";
import { LaneFork } from "@/components/home/lane-fork";
import { Reveal } from "@/components/home/reveal";
import { Scene } from "@/components/home/scene";
import {
  CaseListMock,
  ChecklistMock,
  DocumentMock,
  ReviewMock,
  TeamMock,
  VolumeMock,
} from "@/components/home/mockups";
import { getActiveBrand } from "@/lib/brand-resolver";
import { getEmailSettings } from "@/features/settings/emails";
import { absoluteUrl } from "@/lib/site-url";
import { jsonLd } from "@/lib/json-ld";

// Home page, built from rev.md: one hero for both audiences, then the page
// forks into two lanes (travelers / businesses), rejoins for pricing, and
// ends at rest with trust signals and a final call to action.
//
// Photos: drop a file into apps/web/public/home/ with one of the names below
// and it replaces the drawing in that scene (JPG, 4:3, about 1600×1200).
// Business features are in early access, so that lane says so plainly.

function photo(name: string) {
  for (const ext of ["jpg", "webp", "png"]) {
    if (existsSync(join(process.cwd(), "public", "home", `${name}.${ext}`))) return `/home/${name}.${ext}`;
  }
  return null;
}

const primary = "btn-primary px-6 motion-safe:hover:scale-[1.02]";

function LaneTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[var(--app-line-strong)] bg-[var(--color-bg)] px-3 py-1 text-xs font-medium uppercase tracking-[0.14em] text-[var(--color-muted-fg)]">
      {children}
    </span>
  );
}

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function LandingPage() {
  const { config } = getActiveBrand();
  const { support_email: supportEmail } = await getEmailSettings();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: config.displayName,
          url: absoluteUrl("/"),
          description: config.metaDescription,
        })}
      />
      {/* 1. Hero */}
      <section aria-labelledby="hero-title" className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-20">
          <Reveal immediate delay={0.3} distance={8} duration={0.5}>
            <h1 id="hero-title" className="font-serif text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.5rem]">
              {config.heroHeadline}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-[var(--color-muted-fg)]">{config.heroSubheadline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Suspense fallback={<Link href="/sign-up" className={primary}>Start my application</Link>}>
                <StartApplicationLink className={primary} label="Start my application" />
              </Suspense>
              <a href="#for-businesses" className="btn-secondary px-6">
                For businesses
              </a>
            </div>
            <ul className="mt-8 space-y-2 text-sm text-[var(--color-muted-fg)]">
              <li className="flex items-start gap-2.5">
                <Landmark aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--color-primary)]" strokeWidth={1.75} />
                <span>
                  <strong className="font-medium text-[var(--color-fg)]">Not a government website.</strong> We assist with
                  preparation; you submit on the official Kenya portal.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Trash aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--color-primary)]" strokeWidth={1.75} />
                Your passport is deleted 30 days after case closure.
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--color-primary)]" strokeWidth={1.75} />
                Pay only when your checklist is complete.
              </li>
            </ul>
          </Reveal>
          <HeroScene />
        </div>
      </section>

      {/* 2. The branch: two lanes */}
      <section aria-label="Two ways to use eTAhelp" className="mx-auto max-w-6xl px-4 sm:px-8">
        <LaneFork />
        <div className="relative grid gap-16 pb-8 md:grid-cols-2 md:gap-x-20">
          {/* Travelers */}
          <div id="for-travelers" className="scroll-mt-28 border-l border-[var(--app-line-strong)] pl-6 md:border-0 md:pl-0">
            <LaneTag>For travelers</LaneTag>
            <h2 className="mt-5 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              For travelers who want it right the first time.
            </h2>
            <div className="mt-10 space-y-14">
              <Scene
                from="left"
                title="A checklist built for your trip."
                caption="Questions adapt to your purpose of travel, how you arrive and where you stay. No irrelevant questions, no surprises at the portal."
                photo={photo("traveler-checklist")}
                alt="A traveler on a train, filling in their checklist on a phone"
              >
                <ChecklistMock />
              </Scene>
              <Scene
                from="left"
                title="Documents checked before you submit."
                caption="Wrong file types, oversized and unreadable files are caught as you upload. On the Assisted tier, a reviewer also catches blurry scans and missing pages."
                photo={photo("traveler-documents")}
                alt="A passport photo page next to a laptop showing a checked upload"
              >
                <DocumentMock />
              </Scene>
              <Scene
                from="left"
                title="A human review when you need it."
                caption="At the Assisted tier, a trained reviewer flags issues and asks for fixes before you submit."
                photo={photo("traveler-review")}
                alt="A reviewer at a desk with a headset, looking at a case"
              >
                <ReviewMock />
              </Scene>
            </div>
            <div className="mt-12">
              <Suspense fallback={<Link href="/sign-up" className={primary}>Start my application</Link>}>
                <StartApplicationLink className={primary} label="Start my application" />
              </Suspense>
            </div>
          </div>

          {/* Businesses */}
          <div id="for-businesses" className="scroll-mt-28 border-l border-[var(--app-line-strong)] pl-6 md:border-0 md:pl-0">
            <div className="flex flex-wrap items-center gap-2">
              <LaneTag>For businesses</LaneTag>
              <span className="rounded-full bg-[var(--app-green-tint)] px-3 py-1 text-xs font-medium text-[var(--app-green-ink)]">
                Now open
              </span>
            </div>
            <h2 className="mt-5 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              For agencies, schools, recruiters, and teams.
            </h2>
            <p className="mt-4 text-sm leading-6 text-[var(--color-muted-fg)]">
              Open a business account and prepare every traveler&apos;s application from one place. The screens below are
              illustrations.
            </p>
            <div className="mt-10 space-y-14">
              <Scene
                from="right"
                title="Every traveler in one dashboard."
                caption="Create cases for employees, students or clients, one at a time or from a spreadsheet. See every status at a glance."
                photo={photo("business-dashboard")}
                alt="The business dashboard listing travelers and their case statuses"
              >
                <CaseListMock />
              </Scene>
              <Scene
                from="right"
                title="Team roles, not shared passwords."
                caption="Invite your staff as owners or members. Everyone works on the same cases, and you can see who started each one."
                photo={photo("business-team")}
                alt="The team page showing an owner and two members with different access"
              >
                <TeamMock />
              </Scene>
              <Scene
                from="right"
                title="Each traveler confirms their own details."
                caption="Before you pay, each traveler gets an email to check their details and confirm. Cases are paid for one at a time; for larger volumes, talk to us."
                photo={photo("business-billing")}
                alt="A summary of cases: how many travelers have confirmed and how many are waiting"
              >
                <VolumeMock />
              </Scene>
            </div>
            <div className="mt-12 flex flex-col gap-3 sm:flex-row">
              <Link href="/org" className="btn-primary px-6">
                Create a business account <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              <Link href="/business-demo" className="btn-secondary px-6">
                Talk to us first
              </Link>
            </div>
          </div>
        </div>
        <div className="hidden rotate-180 md:block">
          <LaneFork />
        </div>
      </section>

      {/* 3. Pricing, shared */}
      {config.features.showPricingTable && (
        <section aria-labelledby="pricing-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[var(--color-primary)]">Pricing</p>
            <h2 id="pricing-title" className="mt-2 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              One fee per case, shown before you pay.
            </h2>
          </div>
          <div className="mt-12">
            <ServiceCards config={config} ctas="start" animate />
          </div>
          <p className="mt-6 text-sm text-[var(--color-muted-fg)]">
            The government eTA fee is separate: it's set by the Government of Kenya, shown on the official portal and paid there. Not a
            government website.
          </p>
          <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[var(--app-line)] bg-[color-mix(in_srgb,var(--color-primary)_3%,var(--color-bg))] p-6 sm:flex-row sm:items-center">
            <p className="text-sm leading-6">
              <strong className="font-semibold">Partner with eTAhelp.</strong>{" "}
              <span className="text-[var(--color-muted-fg)]">
                We&apos;re talking with agencies and organisations about referrals and a shared dashboard.
              </span>
            </p>
            <Link href="/business-demo" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-[var(--color-primary)] hover:underline">
              Request a demo <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>
      )}

      {/* 4. Trust and close: a resting point, no motion */}
      <section aria-labelledby="trust-title" className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-8">
        <div className="grid gap-10 border-t border-[var(--app-line)] pt-16 lg:grid-cols-2">
          <div>
            <h2 id="trust-title" className="font-serif text-2xl font-semibold tracking-tight">
              Why eTAhelp
            </h2>
            <ul className="mt-6 space-y-4 text-sm leading-6">
              {[
                { icon: Trash, text: "Your passport is deleted 30 days after case closure." },
                {
                  icon: ShieldCheck,
                  text: (
                    <>
                      We follow Kenya&apos;s Data Protection Act.{" "}
                      <Link href="/privacy" className="text-[var(--color-primary)] underline">Privacy notice</Link>
                    </>
                  ),
                },
                { icon: ScrollText, text: "Every status change is recorded. You can see exactly what happened." },
                { icon: Landmark, text: "We are not a government agency. You submit on the official portal." },
              ].map(({ icon: Icon, text }, i) => (
                <li key={i} className="flex items-start gap-3">
                  <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[var(--color-primary)]" strokeWidth={1.75} />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="app-card flex flex-col justify-center p-8">
            <h2 className="font-serif text-2xl font-semibold tracking-tight">Ready to start? It takes 15 minutes.</h2>
            <div className="mt-6 flex flex-wrap gap-3">
              <Suspense fallback={<Link href="/sign-up" className={primary}>Start my application</Link>}>
                <StartApplicationLink className={primary} label="Start my application" />
              </Suspense>
              <a href="#for-businesses" className="btn-secondary px-6">
                For businesses
              </a>
            </div>
            <p className="mt-6 text-sm text-[var(--color-muted-fg)]">
              Support:{" "}
              <a href={`mailto:${supportEmail}`} className="text-[var(--color-primary)] underline">
                {supportEmail}
              </a>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
