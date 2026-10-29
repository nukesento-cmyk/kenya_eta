import { test, expect, type Page } from "@playwright/test";
import {
  FAKE_PASSPORT_PDF,
  FAKE_PHOTO_PNG,
  auditCount,
  completeStaffMfa,
  createCase,
  openSection,
  expectStatus,
  grantStaff,
  isoDate,
  latestOrder,
  outboxStatus,
  PASSWORD,
  profileTermsVersion,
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
    expect(await profileTermsVersion(travelerEmail), "terms acceptance recorded").toBeTruthy();

    // The menu offers each service; the Create Case page starts one.
    await traveler.goto("/dashboard");
    await traveler.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Guided Self-Service" }).click();
    await expect(traveler).toHaveURL(/service=guided_self_service/);
    caseId = await createCase(traveler);
    await expectStatus(traveler, "draft");
    // Inside a case, the sidebar becomes the case's own sections.
    await expect(traveler.getByRole("link", { name: "Back to My Cases" })).toBeVisible();
    await expect(traveler.getByRole("contentinfo").getByRole("link", { name: "Official Resources" })).toBeVisible();
  });

  test("navigation follows sign-in state", async ({ browser }) => {
    // Signed in: the public header offers the traveler's cases, not sign-up.
    await traveler.goto("/");
    const header = traveler.getByRole("navigation", { name: "Main" });
    await expect(header.getByRole("link", { name: "My cases" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Sign in" })).toHaveCount(0);
    await expect(traveler.getByRole("link", { name: "Start your application" })).toHaveAttribute("href", "/cases/new");
    await traveler.goto("/sign-in");
    await expect(traveler).toHaveURL(/\/dashboard/);

    // Signed out: the opposite, and account pages send you to sign in.
    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto("/");
    await expect(visitor.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Sign in" })).toBeVisible();
    await visitor.goto("/dashboard");
    await expect(visitor).toHaveURL(/\/sign-in\?next=%2Fdashboard/);
    await visitor.context().close();

    await traveler.goto(`/cases/${caseId}`);
  });

  test("Pay stays disabled until the questionnaire is complete", async () => {
    await openSection(traveler, "Review & confirmation");
    await expect(traveler.getByText("Still to do")).toBeVisible();
    await expect(traveler.getByRole("button", { name: /^Pay / })).toBeDisabled();
  });

  test("traveler works through every section and uploads their documents", async () => {
    const t = traveler;
    const pdf = (name: string) => ({ name, mimeType: "application/pdf", buffer: FAKE_PASSPORT_PDF });
    const next = () => t.getByRole("button", { name: "Save and continue" }).click();

    await openSection(t, "Personal details");
    await t.getByLabel("Surname (family name)").fill("Traveler");
    await t.getByLabel("Given names").fill("Asha Marie");
    await t.getByLabel("Date of birth").fill("1990-05-17");
    await t.getByLabel("Place of birth (city, town or village)").fill("Leeds");
    await t.getByLabel("Country of birth").selectOption("GB");
    await t.getByLabel("Nationality").selectOption("GB");
    await t.getByLabel("Country of residence").selectOption("GB");
    await t.getByLabel("Email address").fill(travelerEmail);
    await t.getByLabel("Phone number", { exact: true }).fill("+447700900123");
    await t.getByLabel("Permanent home address").fill("1 High Street, Leeds");
    await next();

    // Passport: a mistyped confirmation keeps you on the section.
    await expect(t.getByRole("heading", { level: 1, name: "Passport" })).toBeVisible();
    await t.getByLabel("Passport number", { exact: true }).fill("A1234567");
    await t.getByLabel("Confirm passport number").fill("A1234568");
    await t.getByLabel("Passport type").selectOption("regular");
    await t.getByLabel("Issuing country").selectOption("GB");
    await t.getByLabel("Date of issue").fill(isoDate(-1000));
    await t.getByLabel("Date of expiry").fill(isoDate(3000));
    await t.getByLabel("My passport has at least one blank page").check();
    await next();
    await expect(t.getByText("The two passport numbers don't match.")).toBeVisible();
    await t.getByLabel("Confirm passport number").fill("A1234567");
    await next();

    // Travel details: three subsections.
    await expect(t.getByRole("heading", { level: 1, name: "Purpose of visit" })).toBeVisible();
    // The section shares its name with this question, so ask for the dropdown.
    await t.getByRole("combobox", { name: "Purpose of visit" }).selectOption("tourism");
    await next();
    await t.getByLabel("Arrival date in Kenya").fill(isoDate(30));
    await t.getByLabel("Departure date from Kenya").fill(isoDate(44));
    await t.getByLabel("How are you arriving?").selectOption("air");
    await t.getByLabel("Arrival flight (airline and flight number)").fill("Kenya Airways KQ101");
    await t.getByLabel("Departure flight (airline and flight number)").fill("Kenya Airways KQ100");
    await next();
    await t.getByLabel("Where will you stay?").selectOption("hotel");
    await t.getByLabel("Name of the hotel, lodge or rental").fill("Safari Lodge");
    await t.getByLabel("Address where you'll stay").fill("Ngong Road, Nairobi");
    await next();

    // Supporting documents (only the ones a hotel-staying tourist needs).
    await expect(t.getByRole("heading", { level: 1, name: "Supporting documents" })).toBeVisible();
    await expect(t.getByLabel("Invitation letter")).toHaveCount(0);
    await t.getByLabel("Passport photo page").setInputFiles(pdf("passport.pdf"));
    await expect(t.getByText("Uploaded passport.pdf")).toBeVisible();
    await t.getByLabel("Passport-style photo").setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: FAKE_PHOTO_PNG,
    });
    await expect(t.getByText("Uploaded photo.png")).toBeVisible();
    await t.getByLabel("Return or onward travel booking").setInputFiles(pdf("ticket.pdf"));
    await expect(t.getByText("Uploaded ticket.pdf")).toBeVisible();
    await t.getByLabel("Accommodation booking confirmation").setInputFiles(pdf("hotel.pdf"));
    await expect(t.getByText("Uploaded hotel.pdf")).toBeVisible();
    await next();

    // Going back keeps what was entered.
    await openSection(t, "Passport");
    await expect(t.getByLabel("Passport number", { exact: true })).toHaveValue("A1234567");
    await openSection(t, "Supporting documents");
    await expect(t.getByText("passport.pdf", { exact: true })).toBeVisible();

    // Review & confirmation, with the declarations.
    await openSection(t, "Review & confirmation");
    await t.getByRole("radiogroup", { name: /USD 10,000/ }).getByLabel("No").check();
    await t.getByLabel("I have enough money for my stay").check();
    await t.getByLabel(/government eTA fee/).check();
    await t.getByLabel("The information I've given is true and complete").check();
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
    await t.getByRole("checkbox", { name: /I agree to the Terms of Service and refund policy/ }).check();
    await t.getByRole("button", { name: "Continue to secure payment" }).click();

    // We stop at Paystack's hosted page; card entry is Paystack's job, not ours.
    await t.waitForURL(/checkout\.paystack\.com/, { timeout: 30_000 });

    const order = await latestOrder(caseId);
    expect(order, "an order should exist after starting checkout").not.toBeNull();
    expect(order!.terms_version, "checkout terms acceptance recorded").toBeTruthy();

    const first = await sendPaystackChargeSuccess(baseURL!, order!);
    expect(first.json.outcome).toBe("paid");

    await t.goto(`/cases/${caseId}/receipt`);
    await expect(t.getByText("Paid", { exact: true })).toBeVisible();
    // Our fee and the government fee are shown separately.
    await expect(t.getByRole("row", { name: /service fee/ })).toContainText(/KES|Ksh/);
    await expect(t.getByRole("row", { name: /Government of Kenya eTA fee/ })).toContainText("Not included");
    await expect(t.getByText(order!.reference)).toBeVisible();

    await t.goto(`/cases/${caseId}`);
    await expectStatus(t, "in_progress");

    // The "payment received" email went through the outbox and was sent.
    await expect
      .poll(() => outboxStatus(caseId, "payment_confirmed"), { timeout: 15_000 })
      .toBe("sent");
  });

  test("staff requests a correction", async () => {
    test.skip(!caseId, "needs the case from earlier steps");
    await signUp(staff, staffEmail, "Sam Reviewer");
    await grantStaff(staffEmail, "admin");

    // Staff pages require an authenticator code; first visit enrols one.
    await staff.goto(`/admin/cases/${caseId}`);
    await completeStaffMfa(staff);
    await staff.goto(`/admin/cases/${caseId}`);
    await expect(staff.getByText("A1234567").first()).toBeVisible(); // answers are shown

    // Opening a document goes through a logged, one-minute link.
    const href = await staff.getByRole("link", { name: "passport.pdf" }).getAttribute("href");
    expect(href).toMatch(/^\/admin\/documents\//);
    const open = await staff.request.get(href!, { maxRedirects: 0 });
    expect(open.status()).toBe(303);
    expect(open.headers()["location"]).toContain("token=");
    expect(await auditCount("document.viewed", caseId)).toBeGreaterThan(0);

    await staff
      .getByPlaceholder("What should the traveler fix?", { exact: false })
      .fill("Please upload a clearer passport scan.");
    await staff.getByRole("button", { name: "Request correction" }).click();
    await expectStatus(staff, "awaiting_customer");
  });

  test("traveler sees the request, fixes it and resubmits", async () => {
    const t = traveler;
    await t.goto(`/cases/${caseId}`);
    await expect(t.getByText("Changes requested", { exact: true })).toBeVisible();
    await expect(t.getByText("Please upload a clearer passport scan.").first()).toBeVisible();

    await openSection(t, "Supporting documents");
    await t.getByLabel("Passport photo page").setInputFiles({
      name: "passport-clear.pdf",
      mimeType: "application/pdf",
      buffer: FAKE_PASSPORT_PDF,
    });
    await expect(t.getByText("Uploaded passport-clear.pdf")).toBeVisible();
    await openSection(t, "Review & confirmation");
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

  test("a signed-out visitor following a case link signs in and lands on it", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`/cases/${caseId}`);
    await expect(page).toHaveURL(/\/sign-in\?next=/);
    await page.getByLabel("Email").fill(travelerEmail);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(new RegExp(`/cases/${caseId}$`));
    await page.context().close();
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
