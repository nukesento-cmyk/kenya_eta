import { getActiveBrand } from "@/lib/brand-resolver";

export default async function AboutPage() {
  const { config } = await getActiveBrand();
  return (
    <section className="max-w-3xl mx-auto px-4 py-16">
      <h1 className="text-3xl font-semibold">About {config.displayName}</h1>
      <p className="mt-4 text-[var(--color-fg)]/80">
        {config.displayName} helps international travelers prepare Kenya eTA
        applications correctly. We are not a government agency. We do not
        issue visas, eTAs, or any government authorization. We assist with
        preparation, document review, and case tracking so that you can
        submit confidently on the official portal.
      </p>
      <p className="mt-4 text-[var(--color-fg)]/80">
        Operated by {config.legalEntity}, {config.companyAddress}.
      </p>
    </section>
  );
}