import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { signUpStaff } from "./helpers";

/** A draft post from content/blog, if any (they move to published over time). */
function aDraft() {
  const root = join(__dirname, "..", "content", "blog");
  for (const stream of ["traveler", "business"]) {
    for (const file of readdirSync(join(root, stream))) {
      if (/^draft:\s*true\s*$/m.test(readFileSync(join(root, stream, file), "utf8"))) {
        return `/blog/${stream}/${file.replace(/\.mdx$/, "")}`;
      }
    }
  }
  return null;
}

test.describe("blog and search", () => {
  test("guides index, robots.txt, sitemap and llms.txt are public; private pages aren't indexed", async ({ page, request }) => {
    await page.goto("/blog");
    await expect(page.getByRole("heading", { level: 1, name: "Kenya eTA guides" })).toBeVisible();

    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain("GPTBot");
    expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("<urlset");
    expect(sitemap).toContain("/how-it-works");
    expect(sitemap).not.toContain("/admin");

    const llms = await request.get("/llms.txt");
    expect(llms.headers()["content-type"]).toContain("text/plain");
    expect(await llms.text()).toContain("not the Government of Kenya");

    await page.goto("/sign-in");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("drafts are invisible to visitors", async ({ page }) => {
    const draft = aDraft();
    test.skip(!draft, "every post is published");
    await page.goto(draft!);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain(draft!);
  });

  test("a writer previews drafts and sees the blog's checks, and nothing else", async ({ page }) => {
    await signUpStaff(page, "writer");
    await expect(page).toHaveURL(/\/admin\/blog/);
    await expect(page.getByRole("heading", { name: "Every post passes the checks" })).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Staff" });
    await expect(nav.getByRole("link", { name: "Blog" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Cases" })).toHaveCount(0);
    await page.goto("/admin/cases");
    await expect(page).toHaveURL(/\/admin\/no-access/);

    const draft = aDraft();
    test.skip(!draft, "every post is published");
    await page.goto(draft!);
    await expect(page.getByRole("note")).toContainText("Draft preview");
    // Answer first: the answer box comes straight after the title.
    const article = page.getByRole("article");
    await expect(article.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(article.getByText("TL;DR")).toBeVisible();
    await expect(article.getByRole("complementary", { name: "Common mistake" })).toBeVisible();
    await expect(article.getByText("What to do next")).toBeVisible();

    // The table of contents opens and jumps to a section.
    await article.getByText("On this page").click();
    const firstSection = article.locator("details a").first();
    const target = await firstSection.getAttribute("href");
    await firstSection.click();
    await expect(page).toHaveURL(new RegExp(`${target}$`));
  });
});
