import type { BrandConfig } from "@etahelp/validation";

export const etahelp: BrandConfig = {
  displayName: "eTAhelp",
  tagline: "Your calm path to Kenya",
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
  heroHeadline: "Kenya eTAs, done right — for travelers and the businesses that move them.",
  heroSubheadline:
    "Prepare your application with a personalized checklist and human review. Or bring your agency, school or team onto one dashboard for every traveler, now in early access.",
  // Temporary until support@etahelp.co.ke is set up; change it in Staff → Email addresses (no deploy needed).
  supportEmail: "etahelp@gmail.com",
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
  metaDescription:
    "Get your Kenya eTA right first time: a checklist for your trip, secure uploads and human review before you submit on the official portal. Not a government site.",
  businessSubdomainEnabled: true,
  reservedSubdomains: [],
};