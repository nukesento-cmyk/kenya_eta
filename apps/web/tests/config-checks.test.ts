import { describe, expect, it } from "vitest";
import { checkConfig } from "../src/lib/config-checks";

const good = {
  PAYSTACK_SECRET_KEY: "sk_live_abc",
  NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pk",
  SUPABASE_SERVICE_ROLE_KEY: "srk-value-123",
  NEXT_PUBLIC_SITE_URL: "https://etahelp.com",
  SMTP_URL: "smtps://u:p@smtp.example.com:465",
  EMAIL_FROM: "eTAhelp <help@etahelp.com>",
  STAFF_NOTIFY_EMAIL: "team@etahelp.com",
  CRON_SECRET: "c",
  NEXT_PUBLIC_SENTRY_DSN: "https://o.ingest.sentry.io/1",
  APP_ENV: "production",
  DATABASE_URL: "postgresql://postgres.abc:pw@aws-0-eu-central-1.pooler.supabase.com:6543/postgres",
};
const status = (env: Record<string, string | undefined>, id: string, legal: "draft" | "final" = "final") =>
  checkConfig(env, { legalStatus: legal }).find((c) => c.id === id)!.status;

describe("configuration checks", () => {
  it("passes a complete production setup", () => {
    expect(checkConfig(good, { legalStatus: "final" }).every((c) => c.status === "ok")).toBe(true);
  });

  it("never includes secret values in the details", () => {
    const text = JSON.stringify(checkConfig(good, { legalStatus: "final" }));
    expect(text).not.toContain("sk_live_abc");
    expect(text).not.toContain("u:p@");
    expect(text).not.toContain("srk-value-123");
  });

  it("fails a Paystack test key in production but not in development", () => {
    expect(status({ ...good, PAYSTACK_SECRET_KEY: "sk_test_1" }, "paystack")).toBe("fail");
    expect(status({ ...good, PAYSTACK_SECRET_KEY: "sk_test_1", APP_ENV: "staging" }, "paystack")).toBe("ok");
  });

  it("flags the missing settings that break features", () => {
    expect(status({ ...good, SUPABASE_SERVICE_ROLE_KEY: undefined }, "service-role")).toBe("fail");
    expect(status({ ...good, SMTP_URL: undefined }, "email")).toBe("fail");
    expect(status({ ...good, CRON_SECRET: undefined }, "cron")).toBe("fail");
    expect(status({ ...good, NEXT_PUBLIC_SITE_URL: "http://etahelp.com" }, "site-url")).toBe("fail");
  });

  it("asks for Supabase's transaction pooler in production", () => {
    expect(status({ ...good, DATABASE_URL: "postgresql://postgres:pw@db.abc.supabase.co:5432/postgres" }, "database")).toBe("warn");
    expect(status({ ...good, DATABASE_URL: "postgresql://postgres:pw@127.0.0.1:54322/postgres", APP_ENV: undefined, NODE_ENV: "development" }, "database")).toBe("ok");
    expect(status({ ...good, DATABASE_URL: undefined }, "database")).toBe("fail");
  });

  it("treats staging like development for test keys, and a production build without APP_ENV as production", () => {
    expect(status({ ...good, PAYSTACK_SECRET_KEY: "sk_test_1", APP_ENV: "staging" }, "paystack")).toBe("ok");
    expect(status({ ...good, PAYSTACK_SECRET_KEY: "sk_test_1", APP_ENV: undefined, NODE_ENV: "production" }, "paystack")).toBe("fail");
  });

  it("warns about draft legal pages in production", () => {
    expect(status(good, "legal", "draft")).toBe("warn");
  });
});
