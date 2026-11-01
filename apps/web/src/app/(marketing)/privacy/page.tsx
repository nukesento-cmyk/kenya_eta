import type { Metadata } from "next";
import { getActiveBrand } from "@/lib/brand-resolver";
import { LegalPage } from "@/components/legal-page";
import { getEmailSettings } from "@/features/settings/emails";

// Keep in step with the "eTAhelp — Privacy Notice and Terms of Service" doc,
// and bump LEGAL_VERSION in src/lib/legal.ts whenever the wording changes.

export const metadata: Metadata = {
  title: "Privacy Notice",
  description:
    "How eTAhelp collects, uses, stores and deletes your personal data and documents, including deleting passport copies 30 days after your case closes.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const { config } = getActiveBrand();
  const { privacy_email: privacyEmail } = await getEmailSettings();
  const name = config.displayName;
  return (
    <LegalPage title="Privacy Notice">
      <p>
        {name} is run by {config.legalEntity}, {config.companyAddress}. We are the
        data controller for the personal data described here. Contact us about your
        data at <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>.
      </p>
      <p>
        <strong>We are not the Government of Kenya.</strong> We don&apos;t issue eTAs,
        decide applications or collect government fees. You submit your application
        on the official portal, <a href="https://www.etakenya.go.ke">etakenya.go.ke</a>,
        where the Government processes your data under its own terms.
      </p>

      <h2>What we collect, why, and how long we keep it</h2>
      <table>
        <thead>
          <tr><th>What</th><th>Why</th><th>Lawful basis</th><th>Kept for</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>Account: name, email, password (stored only as a secure hash)</td>
            <td>To sign you in and contact you about your case</td>
            <td>Our contract with you</td>
            <td>While your account is open</td>
          </tr>
          <tr>
            <td>Your eTA answers: name as on passport, contact details, date of birth, passport number, nationality, residence, travel purpose and dates, accommodation</td>
            <td>To prepare and check the information you&apos;ll submit on the official portal</td>
            <td>Our contract with you</td>
            <td>Deleted 30 days after your case is completed or cancelled; 90 days after your last activity if you never pay</td>
          </tr>
          <tr>
            <td>Documents you upload (passport scan)</td>
            <td>To check your answers against your passport</td>
            <td>Our contract with you</td>
            <td>As your answers</td>
          </tr>
          <tr>
            <td>Payments: fee, reference, payment and refund status</td>
            <td>Receipts, refunds and tax records</td>
            <td>Contract; legal obligation</td>
            <td>As required by tax law. We never see your card or mobile-money details: Paystack handles them</td>
          </tr>
          <tr>
            <td>Messages with our team</td>
            <td>To help you and record requested changes</td>
            <td>Our contract with you</td>
            <td>With your case</td>
          </tr>
          <tr>
            <td>If an organisation applies for you: your name and email (given to us by the organisation), and whether and when you confirmed your details</td>
            <td>To ask you to check and confirm your details before the organisation pays, and to tell the organisation your answer</td>
            <td>Your consent, given on the confirmation page; the organisation&apos;s and our legitimate interests until then</td>
            <td>As your answers; your name and email are deleted with them</td>
          </tr>
          <tr>
            <td>Business accounts: the organisation&apos;s name and type, and its members&apos; names and emails</td>
            <td>To run the organisation&apos;s account, invitations and receipts</td>
            <td>Our contract with the organisation</td>
            <td>While the account is open; invitations expire after 14 days</td>
          </tr>
          <tr>
            <td>Contact form: your name, email and message</td>
            <td>To answer you</td>
            <td>Legitimate interests</td>
            <td>Up to 30 days in our sending system, then in our support inbox only as long as needed to help you</td>
          </tr>
          <tr>
            <td>Technical: sign-in cookies, server logs, error reports</td>
            <td>To keep you signed in, secure the service and fix faults</td>
            <td>Legitimate interests</td>
            <td>Cookies until you sign out; error reports contain no name, email or answers</td>
          </tr>
        </tbody>
      </table>
      <p>
        We use only the cookies needed to keep you signed in: no advertising or
        analytics cookies. Our <a href="/cookies">Cookie notice</a> lists them.
      </p>

      <h2 id="organisations">If an organisation applies for you</h2>
      <p>
        An employer, travel agency, school or other organisation can prepare your
        application with a {name} business account. The organisation collects your
        details from you and enters them with us, and it is responsible for doing so
        lawfully, for example by asking you first. We use them only to prepare and
        check your application, as described above.
      </p>
      <ul>
        <li>
          Before the organisation can pay for your case, we email you a link to check
          every detail and confirm, or tell them what&apos;s wrong. Nothing is reviewed by
          our team or paid for until you confirm. If the details change afterwards,
          we ask you again.
        </li>
        <li>
          The organisation may also send you a link to upload your own documents
          (such as your passport photo page and a photo). Files you upload go
          straight into your application, with the same checks and protection as any
          other.
        </li>
        <li>
          These links work for 14 days and show your details to whoever opens them, so
          please don&apos;t forward them. If you don&apos;t know the organisation, don&apos;t
          confirm: choose &ldquo;Something isn&apos;t right&rdquo; and tell us.
        </li>
        <li>
          Everyone in the organisation&apos;s account can see and change your case, and
          receives its emails. Our staff see it as they see any case.
        </li>
        <li>
          You have the same rights as anyone else here, even without an account: email{" "}
          <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>. For what the
          organisation itself does with your data, ask the organisation.
        </li>
      </ul>

      <h2>Who we share it with</h2>
      <p>
        We don&apos;t sell your data or use it for advertising. Only staff who need it
        can see your case, and only reviewers can open documents, after two-factor
        sign-in. Service providers that process data for us under contract:
        Supabase (database, storage, sign-in), Netlify (hosting), Paystack
        (payments), Sentry (error monitoring, with personal data removed) and our
        email provider. Some process data outside Kenya; we keep a record of each
        transfer and its safeguards as the Data Protection Act requires. We also
        share data when the law requires it.
      </p>

      <h2>Your rights</h2>
      <p>Under the Data Protection Act, 2019 you can ask us, free of charge, to:</p>
      <ul>
        <li>give you a copy of your data (we respond within 7 days);</li>
        <li>correct data that is wrong or incomplete (within 14 days) &mdash; you can also edit your answers while your case is open;</li>
        <li>delete data we no longer need (within 14 days), except records the law requires us to keep;</li>
        <li>stop all or part of our processing, or send your data to you in a machine-readable format.</li>
      </ul>
      <p>
        You can download a copy of your data, or delete your account, yourself at any
        time from the <a href="/account">Account</a> page once signed in. Deleting your
        account removes your documents, answers, messages, name, email and sign-in; we
        keep payment and refund records, without your name or email, because tax law
        requires it. You can&apos;t delete your account while our team is still working on
        a paid case.
      </p>
      <p>
        A person reviews every case; we make no decisions about you by automated means
        alone. For anything else, email <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>{" "}
        from your account&apos;s address to use these rights. If you&apos;re unhappy, you
        can complain to the Office of the Data Protection Commissioner at{" "}
        <a href="https://www.odpc.go.ke">odpc.go.ke</a>.
      </p>

      <h2>How we protect your data</h2>
      <ul>
        <li>Documents are in private storage, opened only through short-lived links.</li>
        <li>Staff sign in with a password and an authenticator code; each role sees only what it needs.</li>
        <li>Every change to a case and every staff action is logged.</li>
      </ul>
      <p>
        If a breach puts your data at real risk, we&apos;ll report it to the Data
        Commissioner within 72 hours and tell you as soon as practicable.
      </p>
    </LegalPage>
  );
}
