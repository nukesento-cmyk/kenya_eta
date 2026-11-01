import { afterEach, describe, expect, it, vi } from "vitest";
import { withDbDeadline } from "../src/lib/db-deadline";

describe("withDbDeadline", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns the answer when the query finishes in time", async () => {
    await expect(withDbDeadline(Promise.resolve("row"), "test", 50)).resolves.toBe("row");
  });

  it("passes on the query's own error", async () => {
    await expect(withDbDeadline(Promise.reject(new Error("boom")), "test", 50)).rejects.toThrow("boom");
  });

  it("gives up on a query that never answers, and says so in the log", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const never = new Promise<string>(() => {});
    await expect(withDbDeadline(never, "theme colours", 10)).rejects.toThrow("timed out");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("theme colours"));
  });
});
