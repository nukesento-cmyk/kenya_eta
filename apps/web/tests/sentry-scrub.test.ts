import { describe, it, expect } from "vitest";
import { redactText, scrubBreadcrumb, scrubEvent } from "../src/lib/sentry-scrub";

describe("scrubEvent", () => {
  it("removes who the error happened to and what they sent", () => {
    const event = scrubEvent({
      user: { id: "u1", email: "asha@example.com", ip_address: "1.2.3.4" },
      server_name: "mac100s-macbook-pro",
      request: {
        url: "https://etahelp.com/cases/abc?token=secret",
        cookies: { "sb-access-token": "x" },
        headers: { authorization: "Bearer y" },
        data: { passport_number: "A1234567" },
        query_string: "token=secret",
      },
      extra: { answers: { passport_number: "A1234567" } },
      exception: {
        values: [
          {
            type: "PostgresError",
            value: 'duplicate key (email)=(asha@example.com)',
            stacktrace: { frames: [{ function: "save", vars: { answers: "A1234567" } }] },
          },
        ],
      },
      breadcrumbs: [
        { category: "console", message: "debug asha@example.com" },
        { category: "fetch", data: { url: "/api/x?email=asha@example.com", body: "{}" } },
      ],
    });

    expect(event.user).toBeUndefined();
    expect(event.server_name).toBeUndefined();
    expect(event.extra).toBeUndefined();
    expect(event.request).toEqual({ url: "https://etahelp.com/cases/abc?[filtered]" });
    expect(event.exception.values[0].value).toBe("duplicate key (email)=([email])");
    expect(event.exception.values[0].stacktrace.frames[0].vars).toBeUndefined();
    expect(event.breadcrumbs).toEqual([{ category: "fetch", data: { url: "/api/x?[filtered]" } }]);
    expect(JSON.stringify(event)).not.toMatch(/A1234567|asha@example\.com|secret/);
  });

  it("keeps what's needed to fix the bug", () => {
    const event = scrubEvent({
      message: "Case 769d4364 failed",
      exception: { values: [{ type: "TypeError", value: "x is undefined" }] },
      tags: { route: "/admin/cases/[id]" },
    });
    expect(event.message).toBe("Case 769d4364 failed");
    expect(event.exception.values[0]).toEqual({ type: "TypeError", value: "x is undefined" });
    expect(event.tags).toEqual({ route: "/admin/cases/[id]" });
  });
});

describe("helpers", () => {
  it("redacts emails in text", () => {
    expect(redactText("to a.b+c@mail.co.ke and x@y.io")).toBe("to [email] and [email]");
  });
  it("strips query strings and bodies from breadcrumbs", () => {
    expect(scrubBreadcrumb({ data: { from: "/a?x=1", to: "/b", request_body: "{}" } })).toEqual({
      data: { from: "/a?[filtered]", to: "/b" },
    });
  });
});
