import type { MetadataRoute } from "next";
import { publishedPosts } from "@/lib/blog/posts";
import { absoluteUrl } from "@/lib/site-url";

const PAGES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/how-it-works", priority: 0.9 },
  { path: "/pricing", priority: 0.9 },
  { path: "/blog", priority: 0.8 },
  { path: "/faq", priority: 0.8 },
  { path: "/help", priority: 0.6 },
  { path: "/about", priority: 0.5 },
  { path: "/contact", priority: 0.5 },
  { path: "/business-demo", priority: 0.5 },
  { path: "/resources", priority: 0.5 },
  { path: "/refunds", priority: 0.3 },
  { path: "/privacy", priority: 0.3 },
  { path: "/terms", priority: 0.3 },
  { path: "/cookies", priority: 0.2 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...PAGES.map((p) => ({ url: absoluteUrl(p.path), priority: p.priority })),
    ...publishedPosts().map((post) => ({
      url: absoluteUrl(post.href),
      lastModified: post.updated ?? post.published,
      priority: 0.7,
    })),
  ];
}
