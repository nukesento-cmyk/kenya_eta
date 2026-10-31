import { test, expect } from "@playwright/test";
import { uniqueEmail, withDb } from "./helpers";

/** Public pages every visitor can reach, and the screens shown when things go wrong. */
test.describe("common pages", () => {
  test("an unknown address shows a branded 404", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Go to the home page" })).toBeVisible();
  });

  test("the footer links to every common page, and each one loads", async ({ page }) => {
    // It never claims a status it doesn't know, and links to the real portal.
    await page.goto("/");
    await expect(page.getByRole("contentinfo").getByText("All systems operational")).toHaveCount(0);
    await expect(page.getByRole("contentinfo").getByRole("link", { name: /Official eTA portal/ })).toHaveAttribute(
      "href",
      /etakenya\.go\.ke/,
    );
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    const pages: [string, string, RegExp][] = [
      ["Help", "/help", /^Help$/],
      ["FAQ", "/faq", /Frequently asked questions/],
      ["Contact", "/contact", /Contact us/],
      ["Privacy", "/privacy", /Privacy Notice/],
      ["Terms", "/terms", /Terms of Service/],
      ["Refunds", "/refunds", /Refund & cancellation policy/],
      ["Cookies", "/cookies", /Cookie notice/],
      ["Blog", "/blog", /Kenya eTA guides/],
      ["Official Resources", "/resources", /Official resources/],
    ];
    for (const [label, href, heading] of pages) {
      await expect(footer.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
      await page.goto(href);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    }
  });

  test("FAQ answers open in place", async ({ page }) => {
    await page.goto("/faq");
    await page.getByText("How long must my passport be valid?").click();
    await expect(page.getByText(/At least 6 months after the date you arrive/)).toBeVisible();
  });

  test("the contact form keeps what you typed on errors, then sends to our support inbox", async ({ page }) => {
    const email = uniqueEmail("contact");
    await page.goto("/contact");
    await page.getByLabel("Your name").fill("Cora Contact");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Message").fill("Too short");
    await page.getByRole("button", { name: "Send message" }).click();

    await expect(page.getByRole("main").getByRole("alert")).toContainText("Please fix the highlighted fields");
    await expect(page.getByText("Choose what your message is about.")).toBeVisible();
    await expect(page.getByLabel("Your name")).toHaveValue("Cora Contact");
    await expect(page.getByLabel("Message")).toHaveValue("Too short");

    await page.getByLabel("What is it about?").selectOption("payment");
    await page.getByLabel("Message").fill("I think I was charged twice for my case.");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByRole("heading", { name: "Message sent" })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();

    const rows = await withDb(
      (sql) => sql<{ subject: string; text_body: string }[]>`
        select subject, text_body from email_outbox
        where kind = 'contact_form' and subject like ${"%" + email}`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].subject).toContain("A payment or refund");
    expect(rows[0].text_body).toContain("I think I was charged twice");
  });

  test("header: menus on both sides, the logo exactly in the middle", async ({ page }) => {
    await page.goto("/");
    const banner = page.getByRole("banner");
    const logo = banner.getByRole("link", { name: /eTAhelp/ }).first();
    const [box, viewport] = [await logo.boundingBox(), page.viewportSize()];
    expect(Math.abs(box!.x + box!.width / 2 - viewport!.width / 2)).toBeLessThan(2);

    // Hover opens a menu; its links go to the matching section.
    await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "How it works" }).hover();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /Required documents/ }).click();
    await expect(page).toHaveURL(/\/how-it-works#documents$/);
    await expect(page.getByRole("heading", { name: "What to have ready" })).toBeInViewport();

    // Keyboard: Enter opens, Escape closes and returns focus.
    const about = page.getByRole("navigation", { name: "Support" }).getByRole("button", { name: "About" });
    await about.focus();
    await page.keyboard.press("Enter");
    await expect(about).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("link", { name: /Business partnerships/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(about).toHaveAttribute("aria-expanded", "false");
    await expect(about).toBeFocused();

    // The blog is one click away, as a plain link.
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Blog", exact: true })).toHaveAttribute("href", "/blog");

    // Account actions sit apart from the site menus.
    await expect(page.getByRole("navigation", { name: "Account" }).getByRole("link", { name: "Sign in" })).toBeVisible();
  });

  test("phones: a Menu drawer with expandable sections; the logo stays centred", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
    const logo = page.getByRole("banner").getByRole("link", { name: /eTAhelp/ }).first();
    const box = await logo.boundingBox();
    expect(Math.abs(box!.x + box!.width / 2 - 195)).toBeLessThan(2);

    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await expect(drawer).toBeInViewport();
    await expect(drawer.getByRole("link", { name: "Get started" })).toBeVisible();
    await drawer.getByRole("button", { name: "Pricing", exact: true }).click();
    await drawer.getByRole("link", { name: /Family applications/ }).click();
    await expect(page).toHaveURL(/\/pricing#family$/);
    await expect(drawer).toBeHidden();
  });

  test("home page: one hero, two lanes, shared pricing, and a calm close", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("for travelers and the businesses");
    await expect(page.getByText("Not a government website.").first()).toBeVisible();

    for (const heading of [
      "For travelers who want it right the first time.",
      "For agencies, schools, recruiters, and teams.",
      "One fee per case, shown before you pay.",
      "Why eTAhelp",
      "Ready to start? It takes 15 minutes.",
    ]) {
      await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
    }
    // Business features are presented honestly as early access.
    await expect(page.locator("#for-businesses").getByText("Now open")).toBeVisible();

    // Every "Start my application" goes to sign-up for a visitor.
    const starts = page.getByRole("link", { name: "Start my application" });
    await expect(starts).toHaveCount(3);
    for (const link of await starts.all()) await expect(link).toHaveAttribute("href", "/sign-up");

    // Pricing: Guided and Assisted start a case; Complex starts a conversation.
    await expect(page.getByRole("link", { name: "Start application" })).toHaveCount(2);
    await expect(page.getByRole("link", { name: "Talk to us", exact: true })).toHaveAttribute("href", "/contact");
    await expect(page.getByText(/The government eTA fee is separate: it's set by the Government of Kenya/)).toBeVisible();

    // "For businesses" jumps to the business lane.
    await page.getByRole("link", { name: "For businesses" }).first().click();
    await expect(page.getByRole("heading", { name: "For agencies, schools, recruiters, and teams." })).toBeInViewport();
  });

  test("home page with reduced motion shows everything in its final state", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "A human review when you need it." })).toBeVisible();
    await context.close();
  });

  test("businesses can request a demo", async ({ page }) => {
    const email = uniqueEmail("demo");
    await page.goto("/business-demo");
    await page.getByLabel("Your name").fill("Bea Business");
    await page.getByLabel("Work email").fill(email);
    await page.getByRole("button", { name: "Request a demo" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Please fix the highlighted fields");
    await expect(page.getByLabel("Your name")).toHaveValue("Bea Business");

    await page.getByLabel("Organisation", { exact: true }).fill("Safari Travel Ltd");
    await page.getByLabel("Type of organisation").selectOption("agency");
    await page.getByLabel("Travelers to Kenya a month").selectOption("11–50");
    await page.getByRole("button", { name: "Request a demo" }).click();
    await expect(page.getByRole("heading", { name: "Thanks, we'll be in touch" })).toBeVisible();

    const rows = await withDb(
      (sql) => sql`select subject from email_outbox where kind = 'business_demo' and subject like ${"%" + email}`,
    );
    expect(rows).toHaveLength(1);
  });
});
