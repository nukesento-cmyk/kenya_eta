import { test, expect, type Browser, type Page } from "@playwright/test";
import { createCase, outboxStatus, signUp, signUpStaff, staffRole, uniqueEmail } from "./helpers";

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
    await page.goto("/admin/staff");
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto("/admin/appearance");
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto("/admin/audit");
    await expect(page).toHaveURL(/\/dashboard/);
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
    await expect(page).toHaveURL(/\/dashboard/);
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
});
