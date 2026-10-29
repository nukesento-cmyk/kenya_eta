import { describe, expect, it } from "vitest";
import { MAX_EMAIL_ATTEMPTS, nextRetryDelayMs } from "../src/lib/retry-schedule";

describe("email retry schedule", () => {
  it("backs off after each failure", () => {
    expect(nextRetryDelayMs(1)).toBe(60_000);
    expect(nextRetryDelayMs(2)).toBe(300_000);
    expect(nextRetryDelayMs(5)).toBe(6 * 3_600_000);
  });

  it("gives up after the last attempt", () => {
    expect(MAX_EMAIL_ATTEMPTS).toBe(6);
    expect(nextRetryDelayMs(6)).toBeNull();
    expect(nextRetryDelayMs(10)).toBeNull();
  });
});
