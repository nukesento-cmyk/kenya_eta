import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site-url";

// Private areas stay out of search engines and AI crawlers alike; public
// pages and guides are open to both (that's how answer engines can cite us).
const PRIVATE = ["/admin", "/api", "/cases", "/dashboard", "/account", "/messages", "/org", "/confirm", "/upload", "/callback", "/staff-verification"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      {
        // Named so the choice is explicit: AI answer engines may read and cite public pages.
        userAgent: ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "PerplexityBot", "Google-Extended", "Applebot-Extended"],
        allow: "/",
        disallow: PRIVATE,
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
