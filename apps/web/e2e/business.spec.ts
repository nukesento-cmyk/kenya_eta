import { test, expect, type Page } from "@playwright/test";
import { completeQuestionnaire, FAKE_PASSPORT_PDF, signUp, signUpStaff, uniqueEmail, withDb } from "./helpers";

/** Signs up, creates a business account, and returns its name. */
async function createOrganisation(page: Page, label: string) {
  await signUp(page, uniqueEmail(`${label}-owner`), `E2E ${label} owner`);
  const name = `E2E ${label} ${Date.now()}`;
  await page.goto("/org");
  await page.getByLabel("Organisation name").fill(name);
  await page.getByLabel("What kind of organisation is it?").selectOption("company");
  await page.getByRole("button", { name: "Create business account" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible({ timeout: 30_000 });
  return name;
}

/** The link in the newest email of this kind to this address. */
async function emailedLink(kind: string, to: string, path: RegExp) {
  let link = "";
  await expect
    .poll(async () => {
      const rows = await withDb(
        (sql) => sql`select text_body from email_outbox where kind = ${kind} and to_address = ${to} order by created_at desc limit 1`,
      );
      link = (rows[0]?.text_body as string | undefined)?.match(path)?.[0] ?? "";
      return link;
    })
    .not.toBe("");
  return link;
}

test.describe("eTAhelp Business", () => {
  test("an organisation applies for a traveler, who confirms before it can be paid", async ({ page, browser }) => {
    const org = await createOrganisation(page, "apply");
    const travelerEmail = uniqueEmail("org-traveler");

    await page.goto("/org/cases/new");
    await page.getByLabel("Traveler's full name").fill("Pat Payer");
    await page.getByLabel("Traveler's email").fill(travelerEmail);
    await page.getByRole("button", { name: "Start case" }).click();
    await expect(page).toHaveURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 30_000 });
    const caseUrl = page.url().split("?")[0];
    // A new case opens on its first section; the traveler panel is on the overview.
    await page.goto(`${caseUrl}?step=overview`);
    await expect(page.getByText("For Pat Payer")).toBeVisible();
    await expect(page.getByText("Not asked yet")).toBeVisible();

    await completeQuestionnaire(page, travelerEmail, { expectPay: false });
    await expect(page.getByRole("link", { name: /^Pay / })).toHaveCount(0);
    await page.getByRole("button", { name: "Ask them to confirm" }).click();
    await expect(page.getByText(/Waiting for them to confirm/)).toBeVisible({ timeout: 30_000 });

    // The traveler confirms from the emailed link, without an account.
    const link = await emailedLink("traveler_confirmation", travelerEmail, /http\S+\/confirm\/[A-Za-z0-9_-]{43}/);
    const traveler = await (await browser.newContext()).newPage();
    try {
      await traveler.goto(new URL(link).pathname);
      await expect(traveler.getByText(org).first()).toBeVisible();
      await expect(traveler.getByRole("heading", { name: "Your details" })).toBeVisible();
      await expect(traveler.getByText("Payer", { exact: true })).toBeVisible();
      await traveler.getByRole("button", { name: "Confirm my details" }).click();
      await expect(traveler.getByText(/You've confirmed your details/)).toBeVisible({ timeout: 30_000 });
      // The link can't be used twice.
      await traveler.reload();
      await expect(traveler.getByRole("button", { name: "Confirm my details" })).toHaveCount(0);
    } finally {
      await traveler.context().close();
    }

    // Now it can be paid, and the organisation's list shows it ready.
    // Confirmed: the case opens on the review step, where Pay now works…
    await page.goto(caseUrl);
    await expect(page.getByRole("link", { name: /^Pay / })).toBeVisible();
    // …and the overview shows the confirmation.
    await page.goto(`${caseUrl}?step=overview`);
    await expect(page.getByText(/^Confirmed/)).toBeVisible();
    await page.goto("/org/cases");
    await expect(page.getByRole("row", { name: /Pat Payer/ })).toContainText("Ready to pay");
    // It isn't in the member's personal "My cases".
    await page.goto("/cases");
    await expect(page.getByText("No cases yet.")).toBeVisible();
  });

  test("the traveler uploads their own documents from a link", async ({ page, browser }) => {
    await createOrganisation(page, "upload");
    const travelerEmail = uniqueEmail("org-uploader");
    await page.goto("/org/cases/new");
    await page.getByLabel("Traveler's full name").fill("Una Uploader");
    await page.getByLabel("Traveler's email").fill(travelerEmail);
    await page.getByRole("button", { name: "Start case" }).click();
    await expect(page).toHaveURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 30_000 });
    const caseUrl = page.url().split("?")[0];
    await page.goto(`${caseUrl}?step=overview`);
    await page.getByRole("button", { name: "Ask them to upload documents" }).click();
    await expect(page.getByText(/Upload link sent/)).toBeVisible({ timeout: 30_000 });

    const link = await emailedLink("traveler_upload", travelerEmail, /http\S+\/upload\/[A-Za-z0-9_-]{43}/);
    const traveler = await (await browser.newContext()).newPage();
    try {
      await traveler.goto(new URL(link).pathname);
      await expect(traveler.getByRole("heading", { name: "Upload your documents" })).toBeVisible();
      await traveler
        .getByLabel("Passport photo page")
        .setInputFiles({ name: "my-passport.pdf", mimeType: "application/pdf", buffer: FAKE_PASSPORT_PDF });
      await expect(traveler.getByText("Uploaded my-passport.pdf")).toBeVisible({ timeout: 30_000 });
      // A file that isn't really a PDF is refused, whatever it's called.
      await traveler
        .getByLabel("Passport photo page")
        .setInputFiles({ name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf at all") });
      await expect(traveler.getByText(/isn't a valid PDF, PNG or JPEG/)).toBeVisible({ timeout: 30_000 });
    } finally {
      await traveler.context().close();
    }

    // The organisation sees it on the case.
    await page.goto(`${caseUrl}?step=overview`);
    await expect(page.getByText("traveler uploaded document")).toBeVisible();
  });

  test("owners invite and remove people; members can't manage the team; bulk import reports each row", async ({ page, browser }) => {
    const org = await createOrganisation(page, "team");
    const memberEmail = uniqueEmail("org-member");

    await page.goto("/org/team");
    await page.getByLabel("Email").fill(memberEmail);
    await page.getByRole("button", { name: "Send invitation" }).click();
    await expect(page.getByRole("status")).toContainText(`Invitation sent to ${memberEmail}`);
    await emailedLink("org_invite", memberEmail, /http\S+\/org\/invite\/[A-Za-z0-9_-]{43}/);

    // A new account with the invited address sees the invitation on /org.
    const member = await (await browser.newContext()).newPage();
    try {
      await signUp(member, memberEmail, "E2E member");
      await member.goto("/org");
      await member.getByRole("button", { name: `Join ${org}` }).click();
      await expect(member.getByRole("heading", { level: 1, name: org })).toBeVisible({ timeout: 30_000 });
      await member.goto("/org/team");
      await expect(member.getByRole("button", { name: "Send invitation" })).toHaveCount(0);
      await expect(member.getByRole("button", { name: "Leave organisation" })).toBeVisible();

      // Bulk import: the good row becomes a case, the bad one is reported by line.
      await member.goto("/org/cases/import");
      await member
        .getByLabel("Or paste the rows")
        .fill("traveler_name,traveler_email,service,date_of_birth\nGood Row,good.row@example.com,guided,1990-05-17\nBad Row,not-an-email,premium,17/05/1990\n");
      await member.getByRole("button", { name: "Import" }).click();
      await expect(member.getByRole("status")).toContainText("1 case created, 1 row to fix", { timeout: 30_000 });
      await expect(member.getByText("Line 3")).toBeVisible();
      await expect(member.getByRole("link", { name: "Good Row" })).toBeVisible();

      // The owner removes the member; the case they imported stays with the organisation.
      await page.goto("/org/team");
      const escaped = memberEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      await page.getByRole("row", { name: new RegExp(escaped) }).getByRole("button", { name: "Remove" }).click();
      await expect(page.getByRole("status")).toContainText("Removed");
      await page.goto("/org/cases");
      await expect(page.getByRole("link", { name: "Good Row" })).toBeVisible();
      await member.goto("/org");
      await expect(member.getByRole("button", { name: "Create business account" })).toBeVisible();
    } finally {
      await member.context().close();
    }
  });

  test("staff see every organisation and can pause one", async ({ page, browser }) => {
    const owner = await (await browser.newContext()).newPage();
    try {
      const org = await createOrganisation(owner, "pause");
      await signUpStaff(page, "admin");
      await page.goto(`/admin/organizations?q=${encodeURIComponent(org)}`);
      await page.getByRole("link", { name: org }).click();
      await expect(page.getByRole("heading", { level: 1, name: org })).toBeVisible();
      await page.getByLabel("Reason (for the audit log)").fill("E2E check");
      await page.getByRole("button", { name: "Pause organisation" }).click();
      await expect(page.getByText(/Paused since/)).toBeVisible({ timeout: 30_000 });

      await owner.goto("/org/cases/new");
      await expect(owner.getByText(/account is paused/)).toBeVisible();
      await expect(owner.getByRole("button", { name: "Start case" })).toBeDisabled();

      await page.goto("/admin/audit?category=organizations");
      await expect(page.getByText("Paused an organisation").first()).toBeVisible();
    } finally {
      await owner.context().close();
    }
  });

  test("invoicing: staff turn it on, and a confirmed case goes on the month's invoice", async ({ page, browser }) => {
    // Three people (owner, staff, traveler) and a full questionnaire: more than the default budget.
    test.slow();
    const org = await createOrganisation(page, "invoice");
    const admin = await (await browser.newContext()).newPage();
    try {
      await signUpStaff(admin, "admin");
      await admin.goto(`/admin/organizations?q=${encodeURIComponent(org)}`);
      await admin.getByRole("link", { name: org }).click();
      await admin.getByRole("checkbox", { name: /Monthly invoicing/ }).check();
      await admin.getByLabel("Credit limit (KES)").fill("100000");
      await admin.getByRole("button", { name: "Save billing" }).click();
      await expect(admin.getByRole("status")).toContainText("Billing settings saved", { timeout: 30_000 });
    } finally {
      await admin.context().close();
    }

    // A case, completed and confirmed by its traveler.
    const travelerEmail = uniqueEmail("org-invoiced");
    await page.goto("/org/cases/new");
    await page.getByLabel("Traveler's full name").fill("Ivy Invoiced");
    await page.getByLabel("Traveler's email").fill(travelerEmail);
    await page.getByRole("button", { name: "Start case" }).click();
    await expect(page).toHaveURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 30_000 });
    const caseUrl = page.url().split("?")[0];
    await completeQuestionnaire(page, travelerEmail, { expectPay: false });
    await page.getByRole("button", { name: "Ask them to confirm" }).click();
    const link = await emailedLink("traveler_confirmation", travelerEmail, /http\S+\/confirm\/[A-Za-z0-9_-]{43}/);
    const traveler = await (await browser.newContext()).newPage();
    try {
      await traveler.goto(new URL(link).pathname);
      await traveler.getByRole("button", { name: "Confirm my details" }).click();
      await expect(traveler.getByText(/You've confirmed your details/)).toBeVisible({ timeout: 30_000 });
    } finally {
      await traveler.context().close();
    }

    // "Add to invoice" instead of paying: it goes to our team straight away.
    await page.goto(`${caseUrl}/checkout`);
    await page.getByRole("checkbox", { name: /including business accounts/ }).check();
    await page.getByRole("button", { name: "Add to invoice" }).click();
    await expect(page.getByText("On your organisation's invoice")).toBeVisible({ timeout: 30_000 });
    await page.goto("/org/billing");
    await expect(page.getByText(/Monthly invoice\./)).toBeVisible();
    await expect(page.getByRole("row", { name: /INV-/ })).toContainText("This month (open)");
  });

  test("assign a case, export the list, and switch between organisations", async ({ page }) => {
    const first = await createOrganisation(page, "assign");
    await page.goto("/org/cases/new");
    await page.getByLabel("Traveler's full name").fill("Asa Assigned");
    await page.getByLabel("Traveler's email").fill(uniqueEmail("org-assigned"));
    await page.getByRole("button", { name: "Start case" }).click();
    await expect(page).toHaveURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 30_000 });
    const caseUrl = page.url().split("?")[0];

    await page.goto(`${caseUrl}?step=overview`);
    await page.getByLabel(/Looked after by/).selectOption({ index: 1 });
    // Wait for the save to finish before leaving the page.
    const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/cases/"));
    await page.getByRole("button", { name: "Assign" }).click();
    await saved;
    await page.goto("/org/cases?stage=mine");
    await expect(page.getByRole("link", { name: "Asa Assigned" })).toBeVisible();

    // Owners can export: cases and payments, no passport details.
    const csv = await (await page.request.get("/org/export")).text();
    expect(csv).toContain("Traveler,Traveler email,Stage");
    expect(csv).toContain("Asa Assigned");
    expect(csv).not.toMatch(/passport/i);

    // A second organisation, then back to the first.
    const second = `E2E second ${Date.now()}`;
    await page.goto("/org/new");
    await page.getByLabel("Organisation name").fill(second);
    await page.getByLabel("What kind of organisation is it?").selectOption("other");
    await page.getByRole("button", { name: "Create business account" }).click();
    await expect(page.getByRole("heading", { level: 1, name: second })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("combobox", { name: "Organisation", exact: true }).selectOption({ label: first });
    await page.getByRole("button", { name: "Switch" }).click();
    await expect(page.getByRole("heading", { level: 1, name: first })).toBeVisible({ timeout: 30_000 });
  });
});
