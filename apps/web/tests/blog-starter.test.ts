import { describe, expect, it } from "vitest";
import { starterMdx } from "../src/lib/blog/starter";
import { checkPost } from "../src/lib/blog/schema";

describe("a new post's starting file", () => {
  const file = starterMdx({
    stream: "traveler",
    category: "documents",
    title: 'Photos: what "plain background" means',
    question: "What kind of photo do I need?",
    today: "2026-10-30",
    brief: "Keep it short. */ Don't break the comment.",
  });

  it("has every required field, as a draft", () => {
    for (const field of ["title:", "description:", "category: documents", "tags:", "related:", "answer:", "question:", "tldr:", "mistake:", "sources:", "published: 2026-10-30", "draft: true"]) {
      expect(file).toContain(field);
    }
    expect(file).toContain('title: "Photos: what \\"plain background\\" means"');
    expect(file).toContain("<CommonMistake />");
  });

  it("can't pass the checks until it's written", () => {
    const [, frontmatter, body] = file.split("---\n");
    const problems = checkPost({
      stream: "traveler",
      slug: "photos",
      file: "traveler/photos.mdx",
      // A tiny reading of the generated YAML, enough for this test.
      data: { title: "Photos: what plain background means", description: "TODO: one or two sentences.", category: "documents", tags: ["TODO"], related: [], answer: { question: "What kind of photo do I need?", text: "TODO" }, tldr: ["TODO", "TODO"], mistake: { title: "TODO", body: "TODO" }, published: "2026-10-30", draft: true },
      body,
    });
    expect(frontmatter).toContain("tags: [TODO]");
    expect(problems.length).toBeGreaterThan(0);
  });

  it("keeps the editor's brief inside a comment", () => {
    expect(file).not.toContain("*/ Don't");
  });
});
