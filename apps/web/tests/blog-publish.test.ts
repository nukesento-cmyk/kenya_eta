import { describe, expect, it } from "vitest";
import type { RawPost } from "../src/lib/blog/schema";
import { changeProblems, draftsLinkedFrom, publishedLinkingTo, setFrontmatter, withDraft } from "../src/lib/blog/publish";

const FILE = `---
title: "A post"
published: 2026-10-01
draft: true
next:
  href: /cases/new
  label: "draft: true in a label stays as it is"
---

Body mentions draft: true and stays untouched.
`;

describe("setFrontmatter", () => {
  it("changes only the draft line, and the date when asked", () => {
    const out = setFrontmatter(FILE, { draft: false, published: "2026-10-30" });
    expect(out).toContain("\ndraft: false\n");
    expect(out).toContain("\npublished: 2026-10-30\n");
    expect(out).toContain('label: "draft: true in a label stays as it is"');
    expect(out).toContain("Body mentions draft: true and stays untouched.");
    expect(out.replace("draft: false", "draft: true").replace("2026-10-30", "2026-10-01")).toBe(FILE);
  });

  it("adds draft when the file doesn't have it, and keeps Windows line endings", () => {
    const crlf = '---\r\ntitle: "A"\r\npublished: 2026-10-01\r\n---\r\nBody\r\n';
    expect(setFrontmatter(crlf, { draft: true })).toBe('---\r\ntitle: "A"\r\npublished: 2026-10-01\r\ndraft: true\r\n---\r\nBody\r\n');
  });

  it("refuses a file without frontmatter", () => {
    expect(() => setFrontmatter("no frontmatter", { draft: false })).toThrow(/frontmatter/);
  });
});

const post = (slug: string, draft: boolean, links: string[]): RawPost => ({
  stream: "traveler",
  slug,
  file: `traveler/${slug}.mdx`,
  data: { draft, published: "2026-10-01", title: slug },
  body: links.map((l) => `See [${l}](/blog/traveler/${l}).`).join("\n"),
});

describe("publishing rules", () => {
  const posts = [post("a", true, ["b"]), post("b", true, ["c"]), post("c", true, []), post("live", false, ["d"]), post("d", false, [])];

  it("finds every draft a post links to, directly or through another draft", () => {
    expect(draftsLinkedFrom(posts, "traveler/a")).toEqual(["traveler/b", "traveler/c"]);
    expect(draftsLinkedFrom(posts, "traveler/c")).toEqual([]);
  });

  it("finds live posts that link to a post", () => {
    expect(publishedLinkingTo(posts, "traveler/d")).toEqual(["traveler/live"]);
    expect(publishedLinkingTo(posts, "traveler/a")).toEqual([]);
  });

  it("dates a first publish today and leaves other posts alone", () => {
    const after = withDraft(posts, ["traveler/a"], false, "2026-10-30");
    expect(after[0].data).toMatchObject({ draft: false, published: "2026-10-30" });
    expect(after[1]).toBe(posts[1]);
  });

  it("blocks publishing a post that links to a draft, but not when they go together", () => {
    const alone = changeProblems(posts, ["traveler/a"], false, "2026-10-30");
    expect(alone.join("\n")).toContain("traveler/a: is published but links to the draft b");
    const together = changeProblems(posts, ["traveler/a", "traveler/b", "traveler/c"], false, "2026-10-30");
    expect(together.join("\n")).not.toContain("links to the draft");
  });

  it("blocks unpublishing a post that live posts link to", () => {
    expect(changeProblems(posts, ["traveler/d"], true, "2026-10-30").join("\n")).toContain("traveler/live: is published but links to the draft d");
  });

  it("rejects posts that don't exist", () => {
    expect(changeProblems(posts, ["traveler/nope"], false, "2026-10-30")).toEqual(["traveler/nope: no such post"]);
  });
});
