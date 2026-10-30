import { describe, expect, it } from "vitest";
import { resolveEmailSettings } from "../src/lib/email-settings";

const BRAND = "support@brand.example";

describe("email address settings", () => {
  it("uses the brand's support address when nothing is set", () => {
    const r = resolveEmailSettings({}, {}, BRAND);
    expect(r.values).toEqual({
      support_email: BRAND,
      privacy_email: BRAND,
      contact_inbox: BRAND,
      staff_notify_email: null,
    });
    expect(r.sources.support_email).toBe("default");
  });

  it(".env replaces the built-in defaults, and the others follow the support address", () => {
    const r = resolveEmailSettings({}, { SUPPORT_EMAIL: "help@env.example", STAFF_NOTIFY_EMAIL: "team@env.example" }, BRAND);
    expect(r.values.support_email).toBe("help@env.example");
    expect(r.values.privacy_email).toBe("help@env.example");
    expect(r.values.staff_notify_email).toBe("team@env.example");
    expect(r.sources.support_email).toBe("env");
  });

  it("an admin's value wins over .env, and .env stays the default to go back to", () => {
    const r = resolveEmailSettings({ support_email: "desk@admin.example" }, { SUPPORT_EMAIL: "help@env.example" }, BRAND);
    expect(r.values.support_email).toBe("desk@admin.example");
    expect(r.sources.support_email).toBe("admin");
    expect(r.defaults.support_email).toBe("help@env.example");
    // Privacy follows whatever support address is in use.
    expect(r.values.privacy_email).toBe("desk@admin.example");
  });

  it("ignores values that aren't email addresses", () => {
    const r = resolveEmailSettings({ contact_inbox: "not an email" }, { PRIVACY_EMAIL: "nope" }, BRAND);
    expect(r.values.contact_inbox).toBe(BRAND);
    expect(r.values.privacy_email).toBe(BRAND);
  });
});
