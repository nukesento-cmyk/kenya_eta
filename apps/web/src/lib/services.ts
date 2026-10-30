import type { BrandConfig } from "@etahelp/validation";

/** The three services, as shown on the home and pricing pages. */
export const SERVICES = [
  {
    code: "guided_self_service",
    name: "Guided self-service preparation",
    short: "Guided Self-Service",
    description: "Fill out your information with a personalized checklist and automated completeness checks.",
    includes: ["A checklist built for your trip", "Automatic checks on every answer", "Secure document upload"],
  },
  {
    code: "assisted_preparation",
    name: "Assisted preparation and review",
    short: "Assisted",
    description: "A trained reviewer checks your documents and requests corrections before you submit.",
    includes: ["Everything in Guided", "Human review of your answers and documents", "Correction requests before you submit"],
  },
  {
    code: "complex_coordination",
    name: "Complex case coordination",
    short: "Complex Case",
    description: "For multiple travelers, unusual circumstances, or documentation that needs extra care.",
    includes: ["Everything in Assisted", "Coordination for several travelers", "Help with unusual circumstances"],
  },
] as const;

export type ServiceCode = (typeof SERVICES)[number]["code"];

/** "KES 2,500", or null when this brand has no price set for the service. */
export function servicePrice(config: BrandConfig, code: ServiceCode) {
  const override = config.pricingOverrides?.[code];
  if (!override) return null;
  return `${override.currency} ${(override.amountMinor / 100).toLocaleString("en-KE")}`;
}
