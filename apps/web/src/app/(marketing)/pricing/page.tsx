import { getActiveBrand } from "@/lib/brand-resolver";

const SERVICES = [
  {
    code: "guided_self_service",
    name: "Guided self-service preparation",
    description:
      "Fill out your information with a personalized checklist and automated completeness checks.",
  },
  {
    code: "assisted_preparation",
    name: "Assisted preparation and review",
    description:
      "A trained reviewer checks your documents and requests corrections before you submit.",
  },
  {
    code: "complex_coordination",
    name: "Complex case coordination",
    description:
      "For multiple travelers, unusual circumstances, or documentation that needs extra care.",
  },
] as const;

export default async function PricingPage() {
  const { config } = await getActiveBrand();

  return (
    <section className="max-w-4xl mx-auto px-4 py-16">
      <h1 className="text-3xl font-semibold">Pricing</h1>
      <p className="mt-2 text-[var(--color-muted-fg)]">
        You pay {config.displayName} for assistance. Government eTA fees are
        paid separately through the official Kenya portal.
      </p>

      <div className="mt-10 space-y-4">
        {SERVICES.map((s) => {
          const override = config.pricingOverrides?.[s.code];
          const amount = override
            ? `${override.currency} ${(override.amountMinor / 100).toLocaleString()}`
            : "Contact us";
          return (
            <div
              key={s.code}
              className="p-6 rounded-lg border border-[var(--color-muted)] flex justify-between items-start gap-6"
            >
              <div>
                <h3 className="font-semibold">{s.name}</h3>
                <p className="mt-2 text-sm text-[var(--color-fg)]/70">
                  {s.description}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xl font-semibold">{amount}</p>
                <p className="text-xs text-[var(--color-muted-fg)]">per case</p>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-10 text-sm text-[var(--color-muted-fg)]">
        Government fees are set and collected by the official Kenya eTA
        system. {config.displayName} does not issue government authorization
        and cannot guarantee approval.
      </p>
    </section>
  );
}