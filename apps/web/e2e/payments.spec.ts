import { test, expect, type Page } from "@playwright/test";
import {
  completeQuestionnaire,
  createCase,
  expectStatus,
  sendPaystackEvent,
  signUp,
  signUpStaff,
  uniqueEmail,
  withDb,
} from "./helpers";

/**
 * The Phase 3 payment scenarios, end to end with signed test webhooks:
 * failed card, abandoned checkout and retry, amount mismatch, duplicate
 * delivery, and a late payment on a replaced checkout (double payment).
 */
type Order = { id: string; reference: string; amount_minor: number; currency: string; status: string };

const orders = (caseId: string) =>
  withDb((sql) => sql<Order[]>`
    select id, reference, amount_minor, currency, status from orders
    where case_id = ${caseId} order by created_at`);

const payments = (orderId: string) =>
  withDb((sql) => sql<{ status: string }[]>`select status from payments where order_id = ${orderId}`);

const caseEvents = (caseId: string, type: string) =>
  withDb(async (sql) => {
    const [r] = await sql<{ n: number }[]>`
      select count(*)::int as n from case_events where case_id = ${caseId} and event_type = ${type}`;
    return r.n;
  });

async function startCheckout(page: Page) {
  await page.getByRole("link", { name: /^Pay / }).first().click();
  await page.getByRole("checkbox", { name: /I agree to the Terms of Service and refund policy/ }).check();
  await page.getByRole("button", { name: "Continue to secure payment" }).click();
  // We stop at Paystack's hosted page; what happens there is Paystack's job.
  await page.waitForURL(/checkout\.paystack\.com/, { timeout: 30_000 });
}

test.describe.serial("payment scenarios", () => {
  test.skip(
    !process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_test_"),
    "Needs a Paystack TEST secret key in apps/web/.env.local",
  );

  let page: Page;
  let caseId = "";
  let first: Order;
  let second: Order;

  test.beforeAll(async ({ browser }) => {
    page = await (await browser.newContext()).newPage();
  });
  test.afterAll(async () => {
    await page?.context().close();
  });

  test("a traveler gets to payment", async () => {
    const email = uniqueEmail("payer");
    await signUp(page, email, "Pat Payer");
    caseId = await createCase(page);
    await completeQuestionnaire(page, email);
  });

  test("2. a failed card changes nothing", async ({ baseURL }) => {
    await startCheckout(page);
    [first] = await orders(caseId);
    // Paystack only sends charge.success; anything else is ignored.
    const res = await sendPaystackEvent(baseURL!, {
      event: "charge.failed", id: `fail-${Date.now()}`, reference: first.reference,
      amount: first.amount_minor, currency: first.currency, status: "failed",
    });
    expect(res.json.outcome).toBeUndefined();
    expect((await orders(caseId))[0].status).toBe("pending");
    await page.goto(`/cases/${caseId}`);
    await expectStatus(page, "awaiting_payment");
  });

  test("3. an abandoned checkout can be retried, replacing the old one", async () => {
    await startCheckout(page);
    const all = await orders(caseId);
    expect(all).toHaveLength(2);
    [first, second] = all;
    expect(first.status).toBe("cancelled");
    expect(second.status).toBe("pending");
  });

  test("5. a wrong amount is recorded but not fulfilled", async ({ baseURL }) => {
    const res = await sendPaystackEvent(baseURL!, {
      event: "charge.success", id: `short-${Date.now()}`, reference: second.reference,
      amount: second.amount_minor - 100, currency: second.currency, status: "success",
    });
    expect(res.json.outcome).toBe("mismatch");
    expect((await orders(caseId))[1].status).toBe("pending");
    expect(await payments(second.id)).toEqual([{ status: "failed" }]);
    expect(await caseEvents(caseId, "payment_amount_mismatch")).toBe(1);
  });

  test("1 + 4. the right amount pays once, even when delivered twice", async ({ baseURL }) => {
    const event = {
      event: "charge.success", id: `ok-${Date.now()}`, reference: second.reference,
      amount: second.amount_minor, currency: second.currency, status: "success",
    };
    expect((await sendPaystackEvent(baseURL!, event)).json.outcome).toBe("paid");
    expect((await sendPaystackEvent(baseURL!, event)).json.outcome).toBe("duplicate");

    expect((await payments(second.id)).filter((p) => p.status === "successful")).toHaveLength(1);
    expect(await caseEvents(caseId, "payment_confirmed")).toBe(1);
    await page.goto(`/cases/${caseId}`);
    await expectStatus(page, "in_progress");
  });

  test("a late payment on the replaced checkout is flagged for refund, not fulfilled twice", async ({ baseURL }) => {
    const res = await sendPaystackEvent(baseURL!, {
      event: "charge.success", id: `late-${Date.now()}`, reference: first.reference,
      amount: first.amount_minor, currency: first.currency, status: "success",
    });
    expect(res.json.outcome).toBe("needs_refund");
    const [a, b] = await orders(caseId);
    expect(a.status).toBe("cancelled");
    expect(b.status).toBe("paid");
    expect(await caseEvents(caseId, "payment_needs_refund")).toBe(1);
    expect(await caseEvents(caseId, "payment_confirmed")).toBe(1);
  });

  test("finance sees the duplicate payment on the case, with a refund button", async ({ browser }) => {
    const staff = await (await browser.newContext()).newPage();
    await signUpStaff(staff, "finance");
    await staff.goto(`/admin/cases/${caseId}`);
    await expect(staff.getByText("Duplicate payments")).toBeVisible();
    await expect(staff.getByText(first.reference)).toBeVisible();
    await expect(staff.getByRole("button", { name: "Refund this duplicate payment" })).toBeVisible();
    // The main payment's own refund button is still offered separately.
    await expect(staff.getByRole("button", { name: "Refund the full service fee" })).toBeVisible();
    await staff.context().close();
  });
});
