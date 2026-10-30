import { test, expect } from "@playwright/test";
import { PASSWORD, createCase, signUp, testDb, uniqueEmail } from "./helpers";

/**
 * Data-protection self-service: a traveler downloads everything we hold
 * about them, then deletes their account and can no longer sign in.
 */
test("traveler downloads their data and deletes their account", async ({ page }) => {
  const email = uniqueEmail("leaver");
  await signUp(page, email, "Lee Leaver");

  const caseId = await createCase(page);

  // Download my data: the file is theirs, complete, and never cached.
  await page.goto("/account");
  await expect(page.getByRole("link", { name: "Download my data" })).toBeVisible();
  const res = await page.request.get("/api/account/export");
  expect(res.ok()).toBe(true);
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(res.headers()["content-disposition"]).toContain("attachment");
  const data = await res.json();
  expect(data.profile.email).toBe(email);
  expect(data.cases.map((c: { id: string }) => c.id)).toEqual([caseId]);

  // Signed-out visitors can't download anyone's data.
  const anon = await page.context().browser()!.newContext();
  const anonRes = await anon.request.get("/api/account/export", { maxRedirects: 0 });
  expect(anonRes.status()).not.toBe(200);
  await anon.close();

  // Wrong confirmation text does nothing.
  await page.goto("/account");
  const confirm = page.getByLabel("Type DELETE to confirm");
  await confirm.fill("delete");
  await confirm.evaluate((el: HTMLInputElement) => el.removeAttribute("pattern"));
  await page.getByRole("button", { name: "Delete my account" }).click();
  // Scoped to <main>: Next.js adds its own role="alert" route announcer.
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Type DELETE");

  // Real deletion, on a freshly loaded page (React resets a form after its
  // action finishes, which could otherwise wipe what we type).
  await page.goto("/account");
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Delete my account" }).click();
  // Deleting removes files, data and the sign-in, so allow it some time.
  await expect(page).toHaveURL(/\/account-deleted/, { timeout: 45_000 });
  await expect(page.getByRole("heading", { name: "Your account has been deleted" })).toBeVisible();

  const sql = testDb();
  try {
    const [profile] = await sql`select email, full_name from profiles where email = ${email}`;
    expect(profile, "profile anonymised").toBeUndefined();
    const [c] = await sql`select status, answers from cases where id = ${caseId}`;
    expect(c.status).toBe("cancelled");
    expect(c.answers).toEqual({});
    const [req] = await sql`
      select r.status from deletion_requests r
      join cases c on c.owner_user_id = r.subject_user_id
      where c.id = ${caseId}`;
    expect(req.status).toBe("completed");
  } finally {
    await sql.end();
  }

  // The sign-in is gone.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in\?error=/);
});

test("a traveler asks to change their sign-in email", async ({ page }) => {
  const email = uniqueEmail("mover");
  await signUp(page, email, "Mo Mover");
  await page.goto("/account");
  await expect(page.getByText(`You sign in with ${email}`)).toBeVisible();

  await page.getByLabel("New email address").fill(email);
  await page.getByRole("button", { name: "Change email" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("already your email address");

  const next = uniqueEmail("moved");
  await page.getByLabel("New email address").fill(next);
  await page.getByRole("button", { name: "Change email" }).click();
  // Nothing changes until the link in the email is clicked.
  await expect(page.getByRole("main").getByRole("status").first()).toContainText(next, { timeout: 30_000 });
  await expect(page.getByText(`You sign in with ${email}`)).toBeVisible();
});
