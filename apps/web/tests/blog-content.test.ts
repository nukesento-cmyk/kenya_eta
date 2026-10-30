import { describe, expect, it } from "vitest";
import { readRawPosts } from "../src/lib/blog/posts";
import { validatePosts } from "../src/lib/blog/schema";

// The same check that stops `next build`: run it in CI and before you open a
// pull request (`pnpm --filter web test`), so problems show up early.
describe("blog posts in content/blog", () => {
  it("all follow the blog's rules", () => {
    const posts = readRawPosts();
    expect(posts.length).toBeGreaterThan(0);
    expect(validatePosts(posts)).toEqual([]);
  });
});
