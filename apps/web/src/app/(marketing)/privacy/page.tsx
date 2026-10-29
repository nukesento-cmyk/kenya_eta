import { getActiveBrand } from "@/lib/brand-resolver";

export default async function PrivacyPage() {
  const { config } = await getActiveBrand();
  return (
    <section className="max-w-3xl mx-auto px-4 py-16 prose prose-sm">
      <h1 className="text-3xl font-semibold">Privacy Notice</h1>
      <p className="mt-4 text-sm text-[var(--color-muted)]">
        Last updated: [DATE]. Full notice available at{" "}
        <a href={config.privacyPolicyUrl}>{config.privacyPolicyUrl}</a>.
      </p>
      {/* TODO: render full policy from CMS or MDX in Phase 3.5 */}
      <p className="mt-4">
        We process personal data to prepare and review your eTA assistance
        case. We retain passport scans for 30 days after case closure (up to
        6 months if you request extended retention in writing), application
        data for 6 months, payment records for 7 years, communication
        records and audit logs for 12 months. You may request access,
        correction, or deletion by emailing {config.supportEmail}.
      </p>
    </section>
  );
}