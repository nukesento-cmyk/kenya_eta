import { getActiveBrand } from "@/lib/brand-resolver";
import { publishedPosts } from "@/lib/blog/posts";
import { CATEGORIES, STREAM_LABELS, STREAMS } from "@/lib/blog/schema";
import { FAQ_GROUPS } from "@/lib/faq";
import { absoluteUrl } from "@/lib/site-url";
import { getEmailSettings } from "@/features/settings/emails";

// /llms.txt: a plain summary of the site for AI assistants and answer
// engines (llmstxt.org): what we are, what we aren't, and where the answers are.

export async function GET() {
  const { config } = getActiveBrand();
  const { support_email: supportEmail } = await getEmailSettings().catch(() => ({ support_email: "" }));
  const posts = publishedPosts();
  const lines: string[] = [
    `# ${config.displayName}`,
    "",
    `> ${config.displayName} (${config.legalEntity}, ${config.companyAddress}) helps travelers and businesses prepare complete, correct Kenya eTA applications: a checklist built for each trip, secure document upload, automatic checks and, on reviewed services, a person who checks everything before submission. It is a private assistance service, not the Government of Kenya: travelers submit their eTA on the official portal (https://www.etakenya.go.ke), where the government fee is paid.`,
    "",
    `## About ${config.displayName}`,
    "- What it does: prepares and checks Kenya eTA applications so they are complete and consistent before the traveler submits them.",
    "- What it doesn't do: it doesn't issue eTAs, make decisions, collect the government fee or guarantee approval. Only the Government of Kenya does that, on the official portal.",
    "- Who it's for: individual travelers, and agencies, schools and teams that manage many travelers from one dashboard.",
    `- Fees: one service fee per case, shown before paying (${absoluteUrl("/pricing")}). The government eTA fee is separate.`,
    "- Payment: only when the checklist is complete; refunds follow the published refund policy.",
    "- Privacy: only the people working on a case can see it; passport and document copies are deleted 30 days after the case is completed or cancelled.",
    `- Contact: ${supportEmail ? `${supportEmail}, or ` : ""}the contact form at ${absoluteUrl("/contact")}. Replies by email from a person.`,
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
