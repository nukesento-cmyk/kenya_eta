import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { signUpStaff, withDb } from "./helpers";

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

  test("an admin adds a post and assigns it; the writer gets it with a starting file", async ({ browser }) => {
    const writer = await (await browser.newContext()).newPage();
    const writerEmail = await signUpStaff(writer, "writer");
    const admin = await (await browser.newContext()).newPage();
    await signUpStaff(admin, "admin");
    const title = `What to check before you fly ${Date.now()}`;
    try {
      await admin.goto("/admin/blog");
      await admin.getByLabel("Title").fill(title);
      await admin.getByLabel("Section").selectOption("traveler:logistics");
      await admin.getByLabel("The question it answers").fill("What should I check before I fly to Kenya?");
      await admin.getByLabel("Writer").selectOption({ label: `E2E writer (${writerEmail}) · Writer` });
      await admin.getByLabel("Brief (optional)").fill("Short checklist; link the passport and documents guides.");
      await admin.getByRole("button", { name: "Add and assign" }).click();
      await expect(admin.getByRole("main").getByRole("status")).toContainText(`Assigned "${title}"`, { timeout: 30_000 });

      // The writer is emailed, and sees it as theirs.
      await expect
        .poll(() =>
          withDb(async (sql) => (await sql`select 1 from email_outbox where kind = 'blog_assigned' and to_address = ${writerEmail}`).length),
        )
        .toBe(1);
      await writer.goto("/admin/blog");
      await expect(writer.getByRole("heading", { name: "Your assignments (1)" })).toBeVisible();
      await expect(writer.getByText(title)).toBeVisible();
      // Writers can't add or assign posts.
      await expect(writer.getByRole("button", { name: "Add and assign" })).toHaveCount(0);

      // The starting file has every field, as a draft.
      const download = writer.waitForEvent("download");
      await writer.getByRole("link", { name: "Starting file" }).click();
      const file = await download;
      expect(file.suggestedFilename()).toMatch(/^what-to-check-before-you-fly-\d+\.mdx$/);
      const chunks: Buffer[] = [];
      for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer);
      const content = Buffer.concat(chunks).toString("utf8");
      expect(content).toContain(`title: "${title}"`);
      expect(content).toContain("category: logistics");
      expect(content).toContain("draft: true");
      expect(content).toContain("<CommonMistake />");
    } finally {
      await withDb((sql) => sql`delete from blog_assignments where title = ${title}`);
      await writer.context().close();
      await admin.context().close();
    }
  });

  test("an admin sees what's ready to publish; a writer can't publish", async ({ browser }) => {
    // Doesn't press Publish: on a dev machine that would edit the real post files.
    const draft = aDraft();
    test.skip(!draft, "every post is published");
    const admin = await (await browser.newContext()).newPage();
    await signUpStaff(admin, "admin");
    const writer = await (await browser.newContext()).newPage();
    await signUpStaff(writer, "writer");
    try {
      await admin.goto("/admin/blog");
      const posts = admin.locator("#posts");
      await expect(posts.getByRole("checkbox", { name: /^Publish / }).first()).toBeVisible();
      await expect(posts.getByRole("button", { name: "Publish ticked posts" })).toBeVisible();

      // Publishing needs the "I've checked the sources" box.
      await posts.getByRole("checkbox", { name: /^Publish / }).first().check();
      await posts.getByRole("button", { name: "Publish ticked posts" }).click();
      await expect(admin).toHaveURL(/\/admin\/blog(\?|$)/);
      await expect(admin.getByRole("main").getByRole("status")).toHaveCount(0);

      await writer.goto("/admin/blog");
      await expect(writer.getByRole("button", { name: "Publish ticked posts" })).toHaveCount(0);
      await expect(writer.getByRole("checkbox", { name: /^Publish / })).toHaveCount(0);
    } finally {
      await admin.context().close();
      await writer.context().close();
    }
  });
});
