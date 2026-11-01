import type { Metadata } from "next";
import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";
import { ContentSection, PageIntro } from "@/components/content-section";

export const metadata: Metadata = {
  title: "About",
  description:
    "eTAhelp is a private Kenya eTA assistance service in Nairobi. We help travelers and businesses prepare complete applications; eTAs are issued only on the official government portal.",
  alternates: { canonical: "/about" },
};

const PRINCIPLES = [
  { title: "Accuracy first", body: "Every answer is checked against the rules and your documents, so what you submit is complete and consistent." },
  { title: "Privacy by default", body: "Only the people working on your case can see it. Documents are kept in private storage and deleted when they're no longer needed." },
  { title: "Honest about our role", body: "We're a private service, not the Government. We say clearly what we do, what we don't, and what things cost." },
  { title: "People, not just software", body: "On a reviewed service, a person checks your case, and you can always message the team working on it." },
];

export default function AboutPage() {
  const { config } = getActiveBrand();
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-8">
      <PageIntro title={`About ${config.displayName}`}>
        {config.displayName} helps international travelers prepare Kenya eTA applications correctly, so they can submit
        with confidence on the official portal.
      </PageIntro>

      <ContentSection id="who-we-are" eyebrow="Who we are" title="A private assistance service">
        <div className="space-y-4 leading-7 text-[var(--color-muted-fg)]">
          <p>
            We are not a government agency. We do not issue visas, eTAs or any government authorization, and we
            can&apos;t influence a decision. We help with preparation, document review and case tracking.
          </p>
          <p>
            {config.displayName} is operated by {config.legalEntity}, {config.companyAddress}.
          </p>
        </div>
      </ContentSection>

      <ContentSection id="approach" eyebrow="Our approach" title="Careful, private and plain-spoken">
        <ul className="grid gap-6 sm:grid-cols-2">
          {PRINCIPLES.map((p) => (
            <li key={p.title} className="app-card p-6">
              <h3 className="font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--color-muted-fg)]">{p.body}</p>
            </li>
          ))}
        </ul>
      </ContentSection>

      <ContentSection
        id="partnerships"
        eyebrow="Business partnerships"
        title="Working with travel and corporate teams"
        intro="We work with organisations that send people to Kenya and want each application prepared with the same care."
      >
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { title: "Travel agents & tour operators", body: "Help your clients arrive with the right paperwork, without adding work to your team." },
            { title: "Companies", body: "Staff travel, conferences and project visits, handled consistently." },
            { title: "Organisations & events", body: "Delegations and groups, coordinated with one point of contact." },
          ].map((p) => (
            <div key={p.title} className="rounded-2xl border border-[var(--app-line)] p-6">
              <h3 className="font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--color-muted-fg)]">{p.body}</p>
            </div>
          ))}
        </div>
        <Link href="/contact" className="btn-primary mt-8 px-6">
          Talk to us about a partnership
        </Link>
      </ContentSection>
    </div>
  );
}
