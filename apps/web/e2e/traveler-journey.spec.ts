import { test, expect, type Page } from "@playwright/test";
import {
  FAKE_PASSPORT_PDF,
  completeStaffMfa,
  expectStatus,
  grantStaff,
  isoDate,
  latestOrder,
  sendPaystackChargeSuccess,
  signUp,
  uniqueEmail,
} from "./helpers";

/**
 * The whole Phase 3 + operations loop, as two real people would do it:
 * a traveler and a staff reviewer, each in their own browser session.
 *
 * sign up → create case → answer + upload → pay → (webhook) → paid
 *   → staff requests correction → traveler fixes and resubmits
 *   → staff approves → traveler confirms official submission → staff closes
 */
test.describe.serial("traveler journey", () => {
  let traveler: Page;
  let staff: Page;
  let caseId = "";
  const travelerEmail = uniqueEmail("traveler");
  const staffEmail = uniqueEmail("staff");

  test.beforeAll(async ({ browser }) => {
    traveler = await (await browser.newContext()).newPage();
    staff = await (await browser.newContext()).newPage();
  });

  test.afterAll(async () => {
    await traveler?.context().close();
    await staff?.context().close();
  });

  test("traveler signs up and creates a case", async () => {
    await signUp(traveler, travelerEmail, "Asha Traveler");

    await traveler.goto("/cases/new");
    await traveler.getByLabel("Service").selectOption("guided_self_service");
    await traveler.getByRole("button", { name: "Create case" }).click();

    await expect(traveler).toHaveURL(/\/cases\/[0-9a-f-]{36}$/);
    caseId = traveler.url().split("/").pop()!;
    await expectStatus(traveler, "draft");
  });

  test("Pay stays disabled until the questionnaire is complete", async () => {
    await expect(traveler.getByRole("button", { name: /^Pay / })).toBeDisabled();
  });

  test("traveler answers every question and uploads a passport scan", async () => {
    const t = traveler;
    await t.getByLabel("Full name (as on passport)").fill("Asha Traveler");
    await t.getByLabel("Contact email").fill(travelerEmail);
    await t.getByLabel("Contact telephone").fill("+254700000000");
    await t.getByLabel("Date of birth").fill("1990-05-17");
    await t.getByLabel("Passport number").fill("A1234567");
    await t.getByLabel("Nationality").fill("GB");
    await t.getByLabel("Country of residence").fill("GB");
    await t.getByLabel("Purpose of travel").selectOption("tourism");
    await t.getByLabel("Planned arrival date").fill(isoDate(30));
    await t.getByLabel("Planned departure date").fill(isoDate(44));
    await t.getByLabel("Do you have an accommodation booking?").check();
    await t.getByLabel("Accommodation name and address").fill("Safari Lodge, Nairobi");

    await t.getByLabel("Passport scan").setInputFiles({
      name: "passport.pdf",
      mimeType: "application/pdf",
      buffer: FAKE_PASSPORT_PDF,
    });
    await expect(t.getByText("Uploaded passport.pdf")).toBeVisible();

    await t.getByRole("button", { name: "Continue to payment" }).click();
    await expect(t.getByRole("link", { name: /^Pay / })).toBeVisible();
  });

  test("traveler pays and the webhook marks the case paid", async ({ baseURL }) => {
    test.skip(
      !process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_test_"),
      "Needs a Paystack TEST secret key in apps/web/.env.local",
    );
    const t = traveler;
    await t.getByRole("link", { name: /^Pay / }).click();
    await expect(t.getByText("Government eTA fees are paid separately", { exact: false })).toBeVisible();
    await t.getByRole("button", { name: "Continue to secure payment" }).click();

    // We stop at Paystack's hosted page; card entry is Paystack's job, not ours.
    await t.waitForURL(/checkout\.paystack\.com/, { timeout: 30_000 });

    const order = await latestOrder(caseId);
    expect(order, "an order should exist after starting checkout").not.toBeNull();

    const first = await sendPaystackChargeSuccess(baseURL!, order!);
    expect(first.json.outcome).toBe("paid");

    await t.goto(`/cases/${caseId}/receipt`);
    await expect(t.getByText("Paid", { exact: true })).toBeVisible();

    await t.goto(`/cases/${caseId}`);
    await expectStatus(t, "in_progress");
  });

  test("staff requests a correction", async () => {
    test.skip(!caseId, "needs the case from earlier steps");
    await signUp(staff, staffEmail, "Sam Reviewer");
    await grantStaff(staffEmail, "admin");

    // Staff pages require an authenticator code; first visit enrols one.
    await staff.goto(`/admin/cases/${caseId}`);
    await completeStaffMfa(staff);
    await staff.goto(`/admin/cases/${caseId}`);
    await expect(staff.getByText("A1234567")).toBeVisible(); // answers are shown
    await staff
      .getByPlaceholder("What should the traveler fix?", { exact: false })
      .fill("Please upload a clearer passport scan.");
    await staff.getByRole("button", { name: "Request correction" }).click();
    await expectStatus(staff, "awaiting_customer");
  });

  test("traveler sees the request, fixes it and resubmits", async () => {
    const t = traveler;
    await t.goto(`/cases/${caseId}`);
    await expect(t.getByText("Changes requested")).toBeVisible();
    await expect(t.getByText("Please upload a clearer passport scan.").first()).toBeVisible();

    await t.getByLabel("Passport scan").setInputFiles({
      name: "passport-clear.pdf",
      mimeType: "application/pdf",
      buffer: FAKE_PASSPORT_PDF,
    });
    await expect(t.getByText("Uploaded passport-clear.pdf")).toBeVisible();
    await t.getByRole("button", { name: "Send back for review" }).click();
    await expectStatus(t, "under_review");
  });

  test("staff approves the case for the official portal", async () => {
    await staff.goto(`/admin/cases/${caseId}`);
    await staff.getByRole("button", { name: "Approve: ready for official portal" }).click();
    await expectStatus(staff, "ready_for_handoff");
  });

  test("traveler is sent to the official portal and confirms submission", async () => {
    const t = traveler;
    await t.goto(`/cases/${caseId}`);
    await expect(t.getByRole("link", { name: "etakenya.go.ke" })).toHaveAttribute(
      "href",
      "https://www.etakenya.go.ke",
    );
    await t.getByRole("button", { name: "I've submitted on the official portal" }).click();
    await expectStatus(t, "handed_off");
  });

  test("staff closes the case", async () => {
    await staff.goto(`/admin/cases/${caseId}`);
    await staff.getByRole("button", { name: "Close case" }).click();
    await expectStatus(staff, "completed");
  });

  test("another traveler cannot open this case", async ({ browser }) => {
    const intruder = await (await browser.newContext()).newPage();
    await signUp(intruder, uniqueEmail("intruder"), "Ivan Intruder");
    // The page streams, so check what's shown rather than the HTTP status.
    await intruder.goto(`/cases/${caseId}`);
    await expect(intruder.getByText(/could not be found|404/i).first()).toBeVisible();
    await expect(intruder.getByText("A1234567")).toHaveCount(0);
    await intruder.goto(`/admin/cases/${caseId}`);
    await expect(intruder).toHaveURL(/\/dashboard/);
    // Non-staff can't reach the staff verification page either.
    await intruder.goto("/staff-verification");
    await expect(intruder).toHaveURL(/\/dashboard/);
    await intruder.context().close();
  });
});
