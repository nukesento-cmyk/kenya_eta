import { createHmac } from "node:crypto";
import postgres from "postgres";
import { expect, type Page } from "@playwright/test";

/** Direct DB access for setup/inspection only — never for the thing under test. */
export function testDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL must be set (apps/web/.env.local)");
  return postgres(url, { max: 1 });
}

export function uniqueEmail(role: string) {
  return `e2e-${role}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}

export const PASSWORD = "e2e-Password-123";

export async function signUp(page: Page, email: string, fullName: string) {
  await page.goto("/sign-up");
  await page.getByLabel("Full name").fill(fullName);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("checkbox", { name: /I agree to the Terms of Service/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  // Local Supabase has email confirmation off, so sign-up also signs in.
  await expect(page).toHaveURL(/\/verify-email/);
}

/** Creates a case from the Create Case page and returns its id. */
export async function createCase(page: Page, service = "Guided Self-Service") {
  await page.goto("/cases/new");
  await page.getByRole("button", { name: `Start ${service}` }).click();
  await expect(page).toHaveURL(/\/cases\/[0-9a-f-]{36}$/);
  return page.url().split("/").pop()!.split("?")[0];
}

/** Opens a section from the case workspace's sidebar. */
export async function openSection(page: Page, title: string) {
  await page
    .getByRole("navigation", { name: "Case sections" })
    .getByRole("button", { name: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}

export async function grantStaff(
  email: string,
  role: "admin" | "reviewer" | "support" | "finance",
) {
  const sql = testDb();
  try {
    const rows = await sql`
      insert into staff_members (user_id, role)
      select id, ${role}::staff_role from profiles where email = ${email}
      on conflict (user_id) do update set role = excluded.role
      returning user_id`;
    if (rows.length !== 1) throw new Error(`No profile for ${email} — did the auth trigger run?`);
  } finally {
    await sql.end();
  }
}

export async function latestOrder(caseId: string) {
  const sql = testDb();
  try {
    const [row] = await sql<
      { reference: string; amount_minor: number; currency: string; terms_version: string | null }[]
    >`
      select reference, amount_minor, currency, terms_version from orders
      where case_id = ${caseId} order by created_at desc limit 1`;
    return row ?? null;
  } finally {
    await sql.end();
  }
}

/** Sends a correctly signed charge.success webhook, as Paystack would. */
export async function sendPaystackChargeSuccess(
  baseURL: string,
  order: { reference: string; amount_minor: number; currency: string },
) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error("PAYSTACK_SECRET_KEY must be set");
  const body = JSON.stringify({
    event: "charge.success",
    data: {
      id: Date.now(),
      reference: order.reference,
      amount: order.amount_minor,
      currency: order.currency,
      status: "success",
    },
  });
  const res = await fetch(`${baseURL}/api/webhooks/paystack`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-paystack-signature": createHmac("sha512", secret).update(body).digest("hex"),
    },
    body,
  });
  return { status: res.status, json: (await res.json()) as { outcome?: string } };
}

/** A tiny valid PDF, standing in for a passport scan. */
export const FAKE_PASSPORT_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n" +
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n" +
    "trailer<</Root 1 0 R>>\n%%EOF\n",
);

/** Starts with the PNG signature, which is all the upload check looks at. */
export const FAKE_PHOTO_PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from("fake-photo-for-tests"),
]);

export function isoDate(daysFromToday: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}

export async function expectStatus(page: Page, status: string) {
  // StatusBadge renders the status with spaces, e.g. "awaiting customer".
  await expect(page.getByText(status.replace(/_/g, " "), { exact: true }).first()).toBeVisible();
}

/** RFC 6238 TOTP (SHA-1, 30 s, 6 digits) — what authenticator apps compute. */
export function totp(base32Secret: string, now = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of base32Secret.replace(/=+$/, "").toUpperCase()) {
    const v = alphabet.indexOf(ch);
    if (v < 0) continue;
    bits += v.toString(2).padStart(5, "0");
  }
  const key = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / 30)));
  const hmac = createHmac("sha1", key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = hmac.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 1_000_000).padStart(6, "0");
}

/** First staff visit: enrol an authenticator, then verify, as staff would. */
export async function completeStaffMfa(page: Page) {
  await expect(page).toHaveURL(/\/staff-verification/);
  const secret = (await page.getByTestId("totp-secret").textContent())?.trim();
  if (!secret) throw new Error("No TOTP secret shown on the enrolment page");
  // Avoid a code that expires mid-submit.
  const secondsIntoStep = (Date.now() / 1000) % 30;
  if (secondsIntoStep > 25) await page.waitForTimeout((31 - secondsIntoStep) * 1000);
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Turn on and continue" }).click();
  await expect(page).toHaveURL(/\/admin/);
}

export async function profileTermsVersion(email: string) {
  const sql = testDb();
  try {
    const [row] = await sql<{ terms_version: string | null }[]>`
      select terms_version from profiles where email = ${email}`;
    return row?.terms_version ?? null;
  } finally {
    await sql.end();
  }
}

/** Status of the newest outbox email of this kind for a case, or null. */
export async function outboxStatus(caseId: string, kind: string) {
  const sql = testDb();
  try {
    const [row] = await sql<{ status: string }[]>`
      select status from email_outbox
      where case_id = ${caseId} and kind = ${kind}
      order by created_at desc limit 1`;
    return row?.status ?? null;
  } finally {
    await sql.end();
  }
}

/** Signs up a new person, gives them a staff role and completes MFA setup. */
export async function signUpStaff(
  page: Page,
  role: "admin" | "reviewer" | "support" | "finance",
) {
  const email = uniqueEmail(role);
  await signUp(page, email, `E2E ${role}`);
  await grantStaff(email, role);
  await page.goto("/admin");
  await completeStaffMfa(page);
  return email;
}

export async function staffRole(email: string) {
  const sql = testDb();
  try {
    const [row] = await sql<{ role: string }[]>`
      select s.role from staff_members s join profiles p on p.id = s.user_id
      where p.email = ${email}`;
    return row?.role ?? null;
  } finally {
    await sql.end();
  }
}

/** How many audit log entries of this action mention the case. */
export async function auditCount(action: string, caseId: string) {
  const sql = testDb();
  try {
    const [row] = await sql<{ n: number }[]>`
      select count(*)::int as n from audit_logs
      where action = ${action} and (target_id = ${caseId} or metadata->>'caseId' = ${caseId})`;
    return row.n;
  } finally {
    await sql.end();
  }
}
