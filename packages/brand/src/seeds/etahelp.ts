import type { BrandConfig } from "@etahelp/validation";

export const etahelp: BrandConfig = {
  displayName: "eTAhelp",
  tagline: "Kenya entry, simplified.",
  legalEntity: "eTAhelp Ltd.",
  colors: {
    primary: "#1e3a5f",
    primaryForeground: "#ffffff",
    accent: "#10b981",
    background: "#ffffff",
    foreground: "#0f172a",
    muted: "#f1f5f9",
    mutedForeground: "#475569",
  },
  fontFamily: "Inter",
  logoUrl: "/brands/etahelp/logo.svg",
  faviconUrl: "/brands/etahelp/favicon.ico",
  heroHeadline: "Apply for your Kenya eTA with confidence",
  heroSubheadline:
    "Guided preparation, document review, and payment in one place.",
  supportEmail: "support@etahelp.com",
  privacyPolicyUrl: "https://etahelp.com/privacy",
  termsUrl: "https://etahelp.com/terms",
  companyAddress: "Nairobi, Kenya",
  pricingOverrides: {
    guided_self_service: { amountMinor: 250000, currency: "KES" },
    assisted_preparation: { amountMinor: 500000, currency: "KES" },
    complex_coordination: { amountMinor: 800000, currency: "KES" },
  },
  features: {
    showTestimonials: true,
    showLiveChat: false,
    showPricingTable: true,
    requirePhone: false,
  },
  metaTitle: "eTAhelp — Kenya eTA assistance",
  metaDescription: "Guided Kenya eTA preparation and document review.",
  businessSubdomainEnabled: true,
  reservedSubdomains: [],
};