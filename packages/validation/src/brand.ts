import { z } from "zod";

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Expected a 6-digit hex color");

export const brandFeaturesSchema = z.object({
  showTestimonials: z.boolean().default(true),
  showLiveChat: z.boolean().default(false),
  showPricingTable: z.boolean().default(true),
  requirePhone: z.boolean().default(false),
});

export const pricingOverrideSchema = z.object({
  amountMinor: z.number().int().positive(),
  currency: z.enum(["KES", "USD"]),
});

export const orgSlugSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/, "Invalid slug format");

// Single source of truth for reserved slugs. Both the brand-config
// schema and the signup path consult this set.
export const RESERVED_SLUGS = new Set([
  "www", "admin", "api", "app", "mail", "status", "docs",
  "help", "support", "billing", "auth", "login", "signup",
  "dashboard", "static", "cdn", "assets",
]);

/** A social profile link: https, on that network's own domain, or empty. */
const socialUrl = (hosts: string[]) =>
  z
    .string()
    .url()
    .refine((v) => {
      try {
        const u = new URL(v);
        return u.protocol === "https:" && hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
      } catch {
        return false;
      }
    }, { message: `Must be an https link on ${hosts.join(" or ")}` })
    .optional();

export const socialLinksSchema = z
  .object({
    twitter: socialUrl(["x.com", "twitter.com"]),
    facebook: socialUrl(["facebook.com"]),
    instagram: socialUrl(["instagram.com"]),
    linkedin: socialUrl(["linkedin.com"]),
    youtube: socialUrl(["youtube.com", "youtu.be"]),
    tiktok: socialUrl(["tiktok.com"]),
    whatsapp: socialUrl(["wa.me", "whatsapp.com"]),
  })
  .strict();

export type SocialLinks = z.infer<typeof socialLinksSchema>;

export const brandConfigSchema = z  .object({
    displayName: z.string().min(1).max(80),
    tagline: z.string().min(1).max(200),
    legalEntity: z.string().min(1).max(200),

    colors: z.object({
      primary: hexColorSchema,
      primaryForeground: hexColorSchema,
      accent: hexColorSchema,
      background: hexColorSchema,
      foreground: hexColorSchema,
      // Backgrounds and borders (hover states, table lines). Not for text.
      muted: hexColorSchema,
      // Secondary text (hints, dates, captions). Must stay readable on
      // `background`: at least 4.5:1 contrast (WCAG AA).
      mutedForeground: hexColorSchema.optional(),
    }),
    fontFamily: z.string().min(1).max(100),
    // Absolute URL for logo/favicon, consistent with privacy/terms.
    logoUrl: z.string().min(1),
    faviconUrl: z.string().min(1),

    heroHeadline: z.string().min(1).max(200),
    heroSubheadline: z.string().min(1).max(400),
    supportEmail: z.string().email(),
    supportPhone: z.string().optional(),
    // When the team answers, e.g. "Mon–Fri, 8am–6pm EAT". Shown in the footer.
    supportHours: z.string().max(100).optional(),
    // Company registration number, shown after the © line if set.
    companyRegistration: z.string().max(60).optional(),
    // Only real profiles: each one shows as an icon in the footer.
    socials: socialLinksSchema.optional(),
    // Defaults to https://www.etakenya.go.ke when not set.
    officialPortalUrl: z.string().url().optional(),
    // An external status page (e.g. from your uptime monitor), if you have one.
    statusPageUrl: z.string().url().optional(),

    privacyPolicyUrl: z.string().url(),
    termsUrl: z.string().url(),
    companyAddress: z.string().min(1).max(400),

    pricingOverrides: z.record(z.string(), pricingOverrideSchema).optional(),

    features: brandFeaturesSchema,

    metaTitle: z.string().min(1).max(200),
    metaDescription: z.string().min(1).max(400),
    ogImageUrl: z.string().url().optional(),

    businessSubdomainEnabled: z.boolean().default(false),
    // Any slug in this list must not appear here unless it is intended
    // to be usable by this tenant; the cross-check below rejects the
    // global reserved list to catch copy-paste mistakes.
    reservedSubdomains: z
      .array(orgSlugSchema)
      .default([])
      .refine(
        (list) => {
          const duplicated = list.filter((s, i) => list.indexOf(s) !== i);
          return duplicated.length === 0;
        },
        { message: "reservedSubdomains must not contain duplicates." },
      )
      .refine(
        (list) => list.every((s) => !RESERVED_SLUGS.has(s)),
        {
          message:
            "reservedSubdomains must not include globally reserved slugs.",
        },
      ),
  })
  .strict();

export type BrandConfig = z.infer<typeof brandConfigSchema>;