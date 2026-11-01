import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { RefundTable } from "@/components/refund-table";
import { getEmailSettings } from "@/features/settings/emails";

export const metadata: Metadata = {
  title: "Refund & cancellation policy",
  description:
    "When and how eTAhelp refunds its service fee, stage by stage. The government eTA fee is paid to the Government of Kenya on the official portal; we don't collect or refund it.",
  alternates: { canonical: "/refunds" },
};

// Part of the Terms (same version number). Keep in step with them, and bump
// LEGAL_VERSION in src/lib/legal.ts whenever the wording changes.
export default async function RefundsPage() {
  const { support_email: supportEmail } = await getEmailSettings();
  return (
    <LegalPage title="Refund & cancellation policy">
      <p>
        This explains when we refund our service fee and how. It is part of our{" "}
        <a href="/terms">Terms of Service</a>. The government eTA fee is paid to the Government
        of Kenya on the official portal: we don&apos;t collect it and can&apos;t refund it.
      </p>

      <h2>When you get a refund</h2>
      <RefundTable />

      <h2>Cancelling a case</h2>
      <ul>
        <li>
          <strong>Before you pay:</strong> nothing to do. You can simply stop. An unpaid draft is
          deleted 90 days after your last activity, or straight away if you delete your account.
        </li>
        <li>
          <strong>After you pay, before our review starts:</strong> message us from your case and
          we&apos;ll cancel it and refund the full fee.
        </li>
        <li>
          <strong>After our review has started:</strong> we can still cancel the case, but the fee
          isn&apos;t refunded, because the work has been done.
        </li>
      </ul>

      <h2>How to ask</h2>
      <p>
        Open your case and write to us under <strong>Messages</strong>: that tells us exactly which
        payment you mean. You can also use our <a href="/contact">contact form</a> or email{" "}
        <a href={`mailto:${supportEmail}`}>{supportEmail}</a> with your case reference
        from your receipt.
      </p>

      <h2>Duplicate or wrong charges</h2>
      <p>
        If you&apos;re charged twice for the same case, we spot the extra payment and refund it
        without you having to ask. We email you when it&apos;s done.
      </p>

      <h2>How refunds are paid</h2>
      <p>
        Refunds go back to the card or mobile-money account you paid with, through our payment
        provider, Paystack. Once we&apos;ve sent it, your bank or mobile-money provider can take up to
        10 business days to show it.
      </p>

      <h2>If you disagree</h2>
      <p>
        Reply to our decision and we&apos;ll look at it again. This doesn&apos;t affect your rights
        under Kenyan consumer law.
      </p>
    </LegalPage>
  );
}
