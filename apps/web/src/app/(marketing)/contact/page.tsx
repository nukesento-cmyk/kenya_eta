import type { Metadata } from "next";
import Link from "next/link";
import { getActiveBrand } from "@/lib/brand-resolver";
import { getEmailSettings } from "@/features/settings/emails";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Contact us",
  description:
    "Contact eTAhelp. We read every message and reply by email. Questions about a case go through Messages in your account.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const { config } = getActiveBrand();
  const { support_email: supportEmail } = await getEmailSettings();
  return (
    <div className="mx-auto grid max-w-5xl gap-12 px-4 py-16 sm:px-8 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <h1 className="font-serif text-4xl font-semibold tracking-tight">Contact us</h1>
        <p className="mt-3 text-[var(--color-muted-fg)]">We read every message and reply by email.</p>

        <dl className="mt-10 space-y-6 text-sm">
          <div>
            <dt className="font-medium">About a case you&apos;ve started</dt>
            <dd className="mt-1 leading-6 text-[var(--color-muted-fg)]">
              Open it from{" "}
              <Link href="/cases" className="text-[var(--color-primary)] underline">My Cases</Link>{" "}
              and use Messages. The team working on it sees your details there securely.
            </dd>
          </div>
          <div>
            <dt className="font-medium">About the government eTA itself</dt>
            <dd className="mt-1 leading-6 text-[var(--color-muted-fg)]">
              Decisions, the government fee and status checks are handled only on the{" "}
              <Link href="/resources" className="text-[var(--color-primary)] underline">official portal</Link>.
            </dd>
          </div>
          <div>
            <dt className="font-medium">Email</dt>
            <dd className="mt-1">
              <a href={`mailto:${supportEmail}`} className="text-[var(--color-primary)] underline">
                {supportEmail}
              </a>
            </dd>
          </div>
          {config.supportPhone && (
            <div>
              <dt className="font-medium">Phone</dt>
              <dd className="mt-1">
                <a href={`tel:${config.supportPhone.replace(/\s/g, "")}`} className="text-[var(--color-primary)] underline">
                  {config.supportPhone}
                </a>
              </dd>
            </div>
          )}
          <div>
            <dt className="font-medium">Company</dt>
            <dd className="mt-1 leading-6 text-[var(--color-muted-fg)]">
              {config.legalEntity}
              <br />
              {config.companyAddress}
            </dd>
          </div>
        </dl>
      </div>

      <div>
        <h2 className="sr-only">Send us a message</h2>
        <ContactForm />
      </div>
    </div>
  );
}
