import type { BrandConfig } from "@etahelp/validation";

export const kenyaeta: BrandConfig = {
  displayName: "KenyaETA",
  tagline: "Your Kenya visa, done right.",
  legalEntity: "KenyaETA Services Ltd.",
  colors: {
    primary: "#0f766e",
    primaryForeground: "#ffffff",
    accent: "#f59e0b",
    background: "#fefefe",
    foreground: "#111827",
    muted: "#f3f4f6",
    mutedForeground: "#4b5563",
  },
  fontFamily: "DM Sans",
  logoUrl: "/brands/kenyaeta/logo.svg",
  faviconUrl: "/brands/kenyaeta/favicon.ico",
  heroHeadline: "Kenya eTA made simple",
  heroSubheadline:
    "Fast, reliable assistance for your Kenya entry authorization.",
  supportEmail: "hello@kenyaeta.co.ke",
  privacyPolicyUrl: "https://kenyaeta.co.ke/privacy",
  termsUrl: "https://kenyaeta.co.ke/terms",
  companyAddress: "Nairobi, Kenya",
  pricingOverrides: {
    guided_self_service: { amountMinor: 200000, currency: "KES" },
    assisted_preparation: { amountMinor: 450000, currency: "KES" },
    complex_coordination: { amountMinor: 750000, currency: "KES" },
  },
  features: {
    showTestimonials: false,
    showLiveChat: true,
    showPricingTable: true,
    requirePhone: true,
  },
  metaTitle: "KenyaETA — Fast Kenya eTA help",
  metaDescription: "Reliable Kenya eTA preparation and review.",
  businessSubdomainEnabled: false,
  reservedSubdomains: [],
};