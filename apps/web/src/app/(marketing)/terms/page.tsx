import type { Metadata } from "next";
import { getActiveBrand } from "@/lib/brand-resolver";
import { LegalPage } from "@/components/legal-page";
import { RefundTable } from "@/components/refund-table";
import { getEmailSettings } from "@/features/settings/emails";

// Keep in step with the "eTAhelp — Privacy Notice and Terms of Service" doc,
// and bump LEGAL_VERSION in src/lib/legal.ts whenever the wording changes.

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "The terms for using eTAhelp's Kenya eTA preparation and review service, including fees, refunds and what we do and don't do.",
  alternates: { canonical: "/terms" },
};

export default async function TermsPage() {
  const { config } = getActiveBrand();
  const { support_email: supportEmail } = await getEmailSettings();
  const name = config.displayName;
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms are between you and {config.legalEntity} ({name}). By creating an
        account or paying for a case you agree to them.
      </p>

      <h2>What we do, and what we don&apos;t</h2>
      <p>
        We help you prepare your Kenya eTA application: a guided questionnaire, a check
        of your answers and passport scan, requests for corrections, and step-by-step
        help to submit on the official portal. You can also apply directly on the
        official portal without us.
      </p>
      <ul>
        <li>We don&apos;t submit your application for you, issue eTAs, or influence the Government&apos;s decision.</li>
        <li>We don&apos;t collect or refund the government eTA fee; you pay it on the official portal.</li>
        <li>We don&apos;t guarantee approval or a processing time. Check your eTA status only on the official portal.</li>
      </ul>

      <h2>Fees</h2>
      <p>
        Our fee depends on the service you choose and is shown before you pay. It is
        charged once per case. The government eTA fee is separate.
      </p>

      <h2>Your responsibilities</h2>
      <ul>
        <li>Give true, complete and current information that matches your passport.</li>
        <li>Upload only your own documents, or ones you&apos;re authorised to share.</li>
        <li>Submit on the official portal yourself, in time for your trip.</li>
        <li>Keep your sign-in details private.</li>
      </ul>
      <p>We may cancel a case that uses false information or someone else&apos;s documents.</p>

      <h2 id="business">Business accounts</h2>
      <p>
        An organisation can open a business account to prepare applications for its
        staff, clients or guests. The person who creates it accepts these terms for the
        organisation and confirms they&apos;re allowed to. The organisation agrees to:
      </p>
      <ul>
        <li>apply only for people who have asked it to, or agreed to it, and collect their details lawfully;</li>
        <li>enter true, complete details, and the traveler&apos;s own email address for their confirmation;</li>
        <li>invite only people who work for or with it, and remove them when they leave (owners are responsible for their team);</li>
        <li>
          pay for each case once its traveler has confirmed their details, at the price shown (which includes any automatic
          volume discount): either straight away, or, if we&apos;ve agreed monthly invoicing, on that month&apos;s invoice,
          payable within 14 days of issue. While an invoice is overdue, or the credit limit we agreed is reached, new cases
          are paid for up front.
        </li>
      </ul>
      <p>
        The traveler&apos;s confirmation is required before any case is paid for or
        reviewed; if they decline, the case can&apos;t go ahead until they confirm.
        Refunds work as below and are paid back to the payment used; for a case on an invoice that hasn&apos;t been issued,
        we take it off the invoice instead. We may pause a
        business account that breaks these terms; its members can still see their
        cases, and paid cases carry on. Any arrangement between the organisation and its
        travelers (for example, who pays the organisation) is between them.
      </p>

      <h2 id="refunds">Refund policy</h2>
      <RefundTable />
      <p>
        Ask from your case page or at{" "}
        <a href={`mailto:${supportEmail}`}>{supportEmail}</a>. Your bank
        or mobile-money provider can take up to 10 business days to show a refund.
        The full <a href="/refunds">Refund &amp; cancellation policy</a> explains how
        it works.
      </p>

      <h2>Liability and law</h2>
      <p>
        We provide the service with reasonable care and skill. We&apos;re not responsible
        for the Government&apos;s decision, delays on the official portal, or problems
        caused by incorrect information you gave us. These terms are governed by the
        laws of Kenya.
      </p>
    </LegalPage>
  );
}
