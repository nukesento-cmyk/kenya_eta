import { describe, expect, it } from "vitest";
import { resolveSocialLinks } from "../src/lib/social-links";

describe("footer social links", () => {
  it("uses the .env values that are real profile links, and skips empty ones", () => {
    const { links, invalid } = resolveSocialLinks({
      NEXT_PUBLIC_SOCIAL_INSTAGRAM: "https://www.instagram.com/etahelp",
      NEXT_PUBLIC_SOCIAL_LINKEDIN: "https://www.linkedin.com/company/etahelp",
      NEXT_PUBLIC_SOCIAL_TWITTER: "",
    });
    expect(links).toEqual({
      instagram: "https://www.instagram.com/etahelp",
      linkedin: "https://www.linkedin.com/company/etahelp",
    });
    expect(invalid).toEqual([]);
  });

  it("ignores typos and links to the wrong site", () => {
    const { links, invalid } = resolveSocialLinks({
      NEXT_PUBLIC_SOCIAL_WHATSAPP: ".",
      NEXT_PUBLIC_SOCIAL_FACEBOOK: "https://evil.example/facebook",
      NEXT_PUBLIC_SOCIAL_YOUTUBE: "http://youtube.com/@etahelp",
    });
    expect(links).toEqual({});
    expect(invalid).toEqual([
      "NEXT_PUBLIC_SOCIAL_FACEBOOK",
      "NEXT_PUBLIC_SOCIAL_YOUTUBE",
      "NEXT_PUBLIC_SOCIAL_WHATSAPP",
    ]);
  });

  it(".env wins over the brand settings", () => {
    const { links } = resolveSocialLinks(
      { NEXT_PUBLIC_SOCIAL_TIKTOK: "https://www.tiktok.com/@new" },
      { tiktok: "https://www.tiktok.com/@old", instagram: "https://instagram.com/brand" },
    );
    expect(links).toEqual({ tiktok: "https://www.tiktok.com/@new", instagram: "https://instagram.com/brand" });
  });
});
