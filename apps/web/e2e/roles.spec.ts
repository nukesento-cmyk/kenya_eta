import { test, expect, type Browser, type Page } from "@playwright/test";
import { createCase, outboxStatus, signUp, signUpStaff, staffRole, uniqueEmail, withDb } from "./helpers";

/**
 * Each staff role sees only what its job needs. The menu, the case page and
 * direct URLs all have to agree.
 */
test.describe.serial("staff roles", () => {
  let caseId = "";
  const pages: Page[] = [];

  async function newPage(browser: Browser) {
    const page = await (await browser.newContext()).newPage();
    pages.push(page);
    return page;
  }

  test.afterAll(async () => {
    for (const p of pages) await p.context().close();
  });

  test("a traveler has a case", async ({ browser }) => {
    const t = await newPage(browser);
    await signUp(t, uniqueEmail("roles-traveler"), "Rose Traveler");
    caseId = await createCase(t);
  });

  test("finance: payments, but no answers and no staff admin", async ({ browser }) => {
    const page = await newPage(browser);
    await signUpStaff(page, "finance");
    const nav = page.getByRole("navigation", { name: "Staff" });
    await expect(nav.getByRole("link", { name: "Payments" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Staff" })).toHaveCount(0);
    await expect(page.getByText("Refund service fees")).toBeVisible();

    await page.goto(`/admin/cases/${caseId}`);
    await expect(page.getByText("Your role can't see questionnaire answers.")).toBeVisible();
    await expect(page.getByText("Your role can't open traveler documents.")).toBeVisible();

    await page.goto("/admin/payments");
    await expect(page.getByRole("heading", { name: "Payments" })).toBeVisible();
    // Pages outside their role say so, instead of silently bouncing them.
    for (const path of ["/admin/staff", "/admin/appearance", "/admin/emails", "/admin/audit", "/admin/system"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\/no-access/);
    }
    await expect(page.getByRole("heading", { name: "You don't have access to that page" })).toBeVisible();
    // The page names their role (the header badge is only shown on phones).
    await expect(page.getByRole("main").getByText("Finance", { exact: true })).toBeVisible();

    // On a phone the staff menu is a drawer behind a menu button.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/admin/payments");
    await expect(page.getByRole("navigation", { name: "Staff" })).not.toBeInViewport();
    await page.getByRole("button", { name: "Open staff menu" }).click();
    await page.getByRole("navigation", { name: "Staff" }).getByRole("link", { name: "Overview" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("navigation", { name: "Staff" })).not.toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test("support: answers and messages, but no documents or payments", async ({ browser }) => {
    const page = await newPage(browser);
    await signUpStaff(page, "support");
    const nav = page.getByRole("navigation", { name: "Staff" });
    await expect(nav.getByRole("link", { name: "Payments" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Staff" })).toHaveCount(0);

    await page.goto(`/admin/cases/${caseId}`);
    await expect(page.getByText("Your role can't see questionnaire answers.")).toHaveCount(0);
    await expect(page.getByText("Your role can't open traveler documents.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Refund the full service fee" })).toHaveCount(0);

    await page.goto("/admin/payments");
    await expect(page).toHaveURL(/\/admin\/no-access/);
  });

  test("admin: manages staff, but not their own role", async ({ browser }) => {
    const other = await newPage(browser);
    const reviewerEmail = await signUpStaff(other, "reviewer");

    const page = await newPage(browser);
    const adminEmail = await signUpStaff(page, "admin");
    const nav = page.getByRole("navigation", { name: "Staff" });
    await expect(nav.getByRole("link", { name: "Payments" })).toBeVisible();

    // Assign the traveler's case to the reviewer, who is emailed and sees it as theirs.
    await page.goto(`/admin/cases/${caseId}`);
    await page.getByLabel("Assign to").selectOption({ label: `E2E reviewer (${reviewerEmail})` });
    await page.getByRole("button", { name: "Assign", exact: true }).click();
    // Check the saved assignment itself (slow on a busy dev server), then the page.
    await expect
      .poll(
        () =>
          withDb(async (sql) => {
            const [row] = await sql<{ email: string | null }[]>`
              select p.email from cases c left join profiles p on p.id = c.assigned_to_user_id
              where c.id = ${caseId}`;
            return row?.email ?? null;
          }),
        { timeout: 45_000 },
      )
      .toBe(reviewerEmail);
    await page.reload();
    await expect(page.getByText(`Assigned: ${reviewerEmail}`)).toBeVisible();
    await expect.poll(() => outboxStatus(caseId, "case_assigned"), { timeout: 15_000 }).toBe("sent");
    await other.goto("/admin/cases?filter=unpaid&mine=1");
    await expect(other.locator(`a[href="/admin/cases/${caseId}"]`).first()).toBeVisible();

    await nav.getByRole("link", { name: "Staff" }).click();
    await expect(page).toHaveURL(/\/admin\/staff/);

    // No role picker for yourself.
    await expect(page.getByLabel(`Role for ${adminEmail}`)).toHaveCount(0);

    // Promote the reviewer to support.
    const row = page.getByRole("row", { name: new RegExp(reviewerEmail) });
    await row.getByLabel(`Role for ${reviewerEmail}`).selectOption("support");
    await row.getByRole("button", { name: "Save" }).click();
    // The page re-checks every staff member's authenticator before showing
    // the result, which is slow on a local database full of old test accounts.
    await expect(page.getByRole("status")).toContainText(`${reviewerEmail} is now support`, {
      timeout: 45_000,
    });
    expect(await staffRole(reviewerEmail)).toBe("support");

    // The change is in the audit log.
    await nav.getByRole("link", { name: "Audit log" }).click();
    await page.getByRole("navigation", { name: "Audit categories" }).getByRole("link", { name: "Staff" }).click();
    await expect(page.getByRole("row", { name: new RegExp(`Changed a staff role.*${reviewerEmail}`) })).toBeVisible();

    // System status runs its checks; the public health check answers.
    await nav.getByRole("link", { name: "System status" }).click();
    await expect(page.getByRole("heading", { name: "Operations" })).toBeVisible();
    await expect(page.getByText("Connected.")).toBeVisible();
    expect((await page.request.get("/api/health")).status()).toBe(200);

    // Appearance: unreadable colours can't be saved.
    await nav.getByRole("link", { name: "Appearance" }).click();
    await expect(page).toHaveURL(/\/admin\/appearance/);
    await page.getByLabel("Secondary text", { exact: true }).fill("#f1f5f9");
    await expect(page.getByText(/Secondary text on the page: 1\.\d:1/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Save colours" })).toBeDisabled();
    await page.getByLabel("Secondary text", { exact: true }).fill("#334155");
    await expect(page.getByRole("button", { name: "Save colours" })).toBeEnabled();

    // The reviewer's menu and powers follow the new role.
    await other.goto(`/admin/cases/${caseId}`);
    await expect(other.getByText("Your role can't open traveler documents.")).toBeVisible();
  });

  test("admin: sets the site's email addresses, and can go back to .env", async ({ browser }) => {
    const page = await newPage(browser);
    await signUpStaff(page, "admin");
    const desk = `desk-${Date.now()}@etahelp.example`;
    try {
      await page.getByRole("navigation", { name: "Staff" }).getByRole("link", { name: "Email addresses" }).click();
      await expect(page).toHaveURL(/\/admin\/emails/);
      await page.getByLabel("Support email", { exact: true }).fill(desk);
      await page.getByRole("button", { name: "Save addresses" }).click();
      await expect(page.getByRole("main").getByRole("status")).toContainText("Saved", { timeout: 30_000 });
      await expect(page.getByLabel("Support email", { exact: true })).toHaveValue(desk);

      // The public pages use it straight away.
      await page.goto("/contact");
      // On the page and in the footer.
      await expect(page.getByRole("main").getByRole("link", { name: desk })).toBeVisible();
      await expect(page.getByRole("contentinfo").getByRole("link", { name: desk })).toBeVisible();

      // Clearing the field returns to the .env default.
      await page.goto("/admin/emails");
      await page.getByLabel("Support email", { exact: true }).fill("");
      await page.getByRole("button", { name: "Save addresses" }).click();
      await expect(page.getByRole("main").getByRole("status")).toContainText("Saved", { timeout: 30_000 });
      await page.goto("/contact");
      await expect(page.getByRole("link", { name: desk })).toHaveCount(0);

      const changes = await withDb(
        (sql) => sql`select 1 from audit_logs where action = 'settings.emails_changed' and metadata::text like ${"%" + desk + "%"}`,
      );
      expect(changes.length).toBe(2);
    } finally {
      await withDb((sql) => sql`delete from app_settings where key = 'support_email' and value = ${desk}`);
    }
  });
});
