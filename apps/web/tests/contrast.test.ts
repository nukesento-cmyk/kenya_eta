import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/lib/contrast";
import { checkTheme, type ThemeColors } from "../src/lib/theme-tokens";

const good: ThemeColors = {
  primary: "#1e3a5f",
  primaryForeground: "#ffffff",
  accent: "#10b981",
  background: "#ffffff",
  foreground: "#0f172a",
  muted: "#f1f5f9",
  mutedForeground: "#475569",
};

describe("contrast", () => {
  it("matches WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#767676", "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("accepts the default theme", () => {
    expect(checkTheme(good).ok).toBe(true);
  });

  it("rejects faint secondary text (the old #f1f5f9 on white)", () => {
    const result = checkTheme({ ...good, mutedForeground: "#f1f5f9" });
    expect(result.ok).toBe(false);
    expect(result.problems[0]).toMatch(/Secondary text/);
  });

  it("rejects values that aren't colours", () => {
    expect(checkTheme({ ...good, primary: "red" }).ok).toBe(false);
  });
});
