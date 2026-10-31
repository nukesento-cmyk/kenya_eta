import { describe, expect, it } from "vitest";
import { readRawPosts } from "../src/lib/blog/posts";
import { validatePosts } from "../src/lib/blog/schema";

// The full check, including "no future dates". `pnpm --filter web build` runs
// this file before `next build`, so any problem stops the build. Run it before
// you open a pull request too (`pnpm --filter web test`).
describe("blog posts in content/blog", () => {
  it("all follow the blog's rules", () => {
    const posts = readRawPosts();
    expect(posts.length).toBeGreaterThan(0);
    const today = new Date().toISOString().slice(0, 10);
    expect(validatePosts(posts, today)).toEqual([]);
  });
});
