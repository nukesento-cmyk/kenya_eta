import { describe, expect, it } from "vitest";
import { relatedPosts, toPost, validatePosts, type RawPost } from "../src/lib/blog/schema";

function post(slug: string, links: string[], over: Partial<RawPost["data"]> = {}, body?: string): RawPost {
  return {
    stream: "traveler",
    slug,
    file: `traveler/${slug}.mdx`,
    data: {
      title: `A useful guide called ${slug}`,
      description: "A description long enough for search engines to show it in their results.",
      category: "documents",
      tags: ["documents"],
      related: links.slice(0, 1),
      answer: { question: "What do I need?", text: "A short, direct answer." },
      tldr: ["One point.", "Another point."],
      mistake: { title: "A mistake", body: "What goes wrong and how to avoid it." },
      sources: [{ title: "Official portal", url: "https://www.etakenya.go.ke" }],
      published: "2026-10-30",
      ...over,
    },
    body:
      body ??
      `## First\n\nSee [one](/blog/traveler/${links[0]}) and [two](/blog/traveler/${links[1]}).\n\n<CommonMistake />\n\n## Second\n\nThen [start](/cases/new).\n`,
  };
}

const valid = () => [post("a", ["b", "c"]), post("b", ["a", "c"]), post("c", ["a", "b"])];

describe("blog validator", () => {
  it("accepts posts that follow every rule", () => {
    expect(validatePosts(valid())).toEqual([]);
  });

  it("requires the answer box, the callout, category and tags", () => {
    const posts = valid();
    posts[0] = post("a", ["b", "c"], { answer: undefined, category: "nope", tags: [] }, posts[0].body.replace("<CommonMistake />", ""));
    const problems = validatePosts(posts).join("\n");
    expect(problems).toMatch(/answer.question is required/);
    expect(problems).toMatch(/category must be one of/);
    expect(problems).toMatch(/tags/);
    expect(problems).toMatch(/<CommonMistake \/> exactly once/);
  });

  it("requires two links to other posts and one to a product page", () => {
    const posts = valid();
    posts[0] = post("a", ["b", "c"], {}, "## One\n\nOnly [one](/blog/traveler/b).\n\n<CommonMistake />\n\n## Two\n\nNo product link.\n");
    const problems = validatePosts(posts).join("\n");
    expect(problems).toMatch(/link to at least two other posts in the text \(found 1\)/);
    expect(problems).toMatch(/at least one product page/);
  });

  it("rejects links to posts that don't exist, and published posts linking to drafts", () => {
    const posts = [post("a", ["b", "missing"]), post("b", ["a", "c"], { draft: true }), post("c", ["a", "b"])];
    const problems = validatePosts(posts).join("\n");
    expect(problems).toMatch(/links to \/blog\/traveler\/missing, which doesn't exist/);
    expect(problems).toMatch(/is published but links to the draft b/);
  });

  it("keeps posts brand-neutral", () => {
    const posts = valid();
    posts[1] = post("b", ["a", "c"], {}, posts[1].body + "\nWritten by eTAhelp.\n");
    expect(validatePosts(posts).join("\n")).toMatch(/don't name a brand \(eTAhelp\)/);
  });
});

describe("related posts", () => {
  it("rank listed posts first, then shared category and tags, and skip drafts", () => {
    const all = [
      post("a", ["b", "c"], { related: ["c"], tags: ["fees"] }),
      post("b", ["a", "c"], { tags: ["fees"] }),
      post("c", ["a", "b"], { category: "fees", tags: ["other"] }),
      post("d", ["a", "b"], { tags: ["fees"], draft: true }),
    ].map(toPost);
    expect(relatedPosts(all[0], all).map((p) => p.slug)).toEqual(["c", "b"]);
  });
});

describe("rev.md rules", () => {
  it("limit titles to 60 characters, answers to 60 words and mistakes to 40", () => {
    const posts = valid();
    posts[0] = post("a", ["b", "c"], {
      title: "A".repeat(61),
      answer: { question: "What do I need?", text: "word ".repeat(61) },
      mistake: { title: "A mistake", body: "word ".repeat(41) },
    }, posts[0].body);
    const problems = validatePosts(posts).join("\n");
    expect(problems).toMatch(/title is required \(10–60/);
    expect(problems).toMatch(/at most 60 words \(now 61\)/);
    expect(problems).toMatch(/mistake.body must be at most 40 words/);
  });

  it("need the first sentence to answer the question", () => {
    const posts = valid();
    posts[0] = post("a", ["b", "c"], {
      answer: { question: "Does a transit passenger need an eTA?", text: "It depends. Transit passengers who stay airside don't." },
    }, posts[0].body);
    expect(validatePosts(posts).join("\n")).toMatch(/first sentence/);
  });

  it("need sources, no future dates and no promises we can't keep", () => {
    const posts = valid();
    posts[2] = post("c", ["a", "b"], { sources: [], updated: "2999-01-01" }, posts[2].body + "\nWe apply for you, with guaranteed approval.\n");
    const problems = validatePosts(posts, "2026-10-30").join("\n");
    expect(problems).toMatch(/sources: list at least one source/);
    expect(problems).toMatch(/updated can't be in the future/);
    expect(problems).toMatch(/guaranteed approval", "apply for you/);
  });
});
