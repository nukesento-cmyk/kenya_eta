import { getActiveBrand } from "@/lib/brand-resolver";
import { publishedPosts } from "@/lib/blog/posts";
import { CATEGORIES, STREAM_LABELS, STREAMS } from "@/lib/blog/schema";
import { FAQ_GROUPS } from "@/lib/faq";
import { absoluteUrl } from "@/lib/site-url";

// /llms.txt: a plain summary of the site for AI assistants and answer
// engines (llmstxt.org): what we are, what we aren't, and where the answers are.

export function GET() {
  const { config } = getActiveBrand();
  const posts = publishedPosts();
  const lines: string[] = [
    `# ${config.displayName}`,
    "",
    `> ${config.metaDescription} A private assistance service, not the Government of Kenya: travelers submit their eTA on the official portal (https://www.etakenya.go.ke), where the government fee is paid.`,
    "",
    "## Key pages",
    `- [How it works](${absoluteUrl("/how-it-works")}): the process, required documents, stages and timelines`,
    `- [Pricing](${absoluteUrl("/pricing")}): service fees per case; the government eTA fee is separate`,
    `- [FAQ](${absoluteUrl("/faq")}): short answers to common questions`,
    `- [Refund policy](${absoluteUrl("/refunds")})`,
    `- [Privacy notice](${absoluteUrl("/privacy")})`,
    "",
  ];

  for (const stream of STREAMS) {
    const inStream = posts.filter((p) => p.stream === stream);
    if (!inStream.length) continue;
    lines.push(`## Guides ${STREAM_LABELS[stream].toLowerCase()}`);
    for (const [key, label] of Object.entries(CATEGORIES[stream])) {
      for (const p of inStream.filter((x) => x.category === key)) {
        lines.push(`- [${p.title}](${absoluteUrl(p.href)}) (${label}): ${p.answer.text}`);
      }
    }
    lines.push("");
  }

  lines.push("## Frequently asked questions");
  for (const group of FAQ_GROUPS) for (const item of group.items) lines.push(`- ${item.q} ${item.a}`);
  lines.push("");

  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
