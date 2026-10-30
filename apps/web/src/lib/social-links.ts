import { socialLinksSchema, type SocialLinks } from "@etahelp/validation";

/**
 * Social profiles shown in the footer. Each comes from .env
 * (NEXT_PUBLIC_SOCIAL_TWITTER, …_FACEBOOK, …), falling back to the brand
 * settings. Empty values are skipped, and so is anything that isn't an
 * https link on that network's own site (a typo can't produce a broken or
 * misleading link). Pure, so it's unit-tested.
 */
export function resolveSocialLinks(
  env: Record<string, string | undefined>,
  brandSocials: SocialLinks = {},
): { links: SocialLinks; invalid: string[] } {
  const fromEnv: Record<keyof SocialLinks, string | undefined> = {
    twitter: env.NEXT_PUBLIC_SOCIAL_TWITTER,
    facebook: env.NEXT_PUBLIC_SOCIAL_FACEBOOK,
    instagram: env.NEXT_PUBLIC_SOCIAL_INSTAGRAM,
    linkedin: env.NEXT_PUBLIC_SOCIAL_LINKEDIN,
    youtube: env.NEXT_PUBLIC_SOCIAL_YOUTUBE,
    tiktok: env.NEXT_PUBLIC_SOCIAL_TIKTOK,
    whatsapp: env.NEXT_PUBLIC_SOCIAL_WHATSAPP,
  };

  const links: SocialLinks = {};
  const invalid: string[] = [];
  for (const key of Object.keys(fromEnv) as (keyof SocialLinks)[]) {
    const value = fromEnv[key]?.trim() || brandSocials[key];
    if (!value) continue;
    if (socialLinksSchema.shape[key].safeParse(value).success) links[key] = value;
    else invalid.push(`NEXT_PUBLIC_SOCIAL_${key.toUpperCase()}`);
  }
  return { links, invalid };
}

/** The footer's links, read from this server's environment. */
export function getSocialLinks(brandSocials?: SocialLinks): SocialLinks {
  // Listed one by one so Next.js can also inline them in browser code.
  const { links, invalid } = resolveSocialLinks(
    {
      NEXT_PUBLIC_SOCIAL_TWITTER: process.env.NEXT_PUBLIC_SOCIAL_TWITTER,
      NEXT_PUBLIC_SOCIAL_FACEBOOK: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK,
      NEXT_PUBLIC_SOCIAL_INSTAGRAM: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM,
      NEXT_PUBLIC_SOCIAL_LINKEDIN: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN,
      NEXT_PUBLIC_SOCIAL_YOUTUBE: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE,
      NEXT_PUBLIC_SOCIAL_TIKTOK: process.env.NEXT_PUBLIC_SOCIAL_TIKTOK,
      NEXT_PUBLIC_SOCIAL_WHATSAPP: process.env.NEXT_PUBLIC_SOCIAL_WHATSAPP,
    },
    brandSocials,
  );
  if (invalid.length > 0) {
    console.warn(
      `[socials] Ignored ${invalid.join(", ")}: each must be an https:// link on that network's own site (e.g. https://wa.me/254…).`,
    );
  }
  return links;
}
