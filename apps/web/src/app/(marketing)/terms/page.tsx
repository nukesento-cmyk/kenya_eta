import { getActiveBrand } from "@/lib/brand-resolver";
import { LegalPage } from "@/components/legal-page";

// Keep in step with the "eTAhelp — Privacy Notice and Terms of Service" doc,
// and bump LEGAL_VERSION in src/lib/legal.ts whenever the wording changes.
export default function TermsPage() {
  const { config } = getActiveBrand();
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

      <h2 id="refunds">Refund policy</h2>
      <table>
        <thead>
          <tr><th>Situation</th><th>Refund</th></tr>
        </thead>
        <tbody>
          <tr><td>You ask before our team starts reviewing your case</td><td>Full refund</td></tr>
          <tr><td>We cancel your case, or can&apos;t deliver the service</td><td>Full refund</td></tr>
          <tr><td>You were charged twice or the wrong amount</td><td>Full refund of the extra charge</td></tr>
          <tr><td>You ask after our review has started</td><td>No refund</td></tr>
          <tr><td>The Government refuses or delays your eTA</td><td>No refund: our service was delivered</td></tr>
        </tbody>
      </table>
      <p>
        Ask from your case page or at{" "}
        <a href={`mailto:${config.supportEmail}`}>{config.supportEmail}</a>. Your bank
        or mobile-money provider can take up to 10 business days to show a refund.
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
