import { contrastRatio, MIN_TEXT_CONTRAST } from "./contrast";

// Shared by the server (validation, CSS variables) and the Appearance page.

export const THEME_TOKENS = [
  { key: "primary", label: "Primary", hint: "Buttons, links and headings that stand out" },
  { key: "primaryForeground", label: "Text on primary", hint: "Text on primary buttons" },
  { key: "accent", label: "Accent", hint: "Highlights" },
  { key: "background", label: "Page background", hint: "Behind everything" },
  { key: "foreground", label: "Main text", hint: "Headings and body text" },
  { key: "mutedForeground", label: "Secondary text", hint: "Hints, dates, captions, descriptions" },
  { key: "muted", label: "Subtle backgrounds and borders", hint: "Table lines, hover states, input borders. Not used for text" },
] as const;

export type ThemeKey = (typeof THEME_TOKENS)[number]["key"];
export type ThemeColors = Record<ThemeKey, string>;

export const FALLBACK_MUTED_FOREGROUND = "#475569";

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Text/background pairs that must be readable. */
export const CONTRAST_CHECKS: { text: ThemeKey; on: ThemeKey; label: string }[] = [
  { text: "foreground", on: "background", label: "Main text on the page" },
  { text: "mutedForeground", on: "background", label: "Secondary text on the page" },
  { text: "primaryForeground", on: "primary", label: "Text on primary buttons" },
];

export function checkTheme(colors: ThemeColors) {
  const badHex = THEME_TOKENS.filter((t) => !HEX.test(colors[t.key] ?? ""));
  if (badHex.length) {
    return {
      ok: false as const,
      problems: badHex.map((t) => `${t.label} must be a colour like #1e3a5f.`),
      results: [],
    };
  }
  const results = CONTRAST_CHECKS.map((c) => {
    const ratio = contrastRatio(colors[c.text], colors[c.on]);
    return { ...c, ratio, pass: ratio >= MIN_TEXT_CONTRAST };
  });
  const problems = results
    .filter((r) => !r.pass)
    .map(
      (r) =>
        `${r.label} is too faint (${r.ratio.toFixed(1)}:1; needs at least ${MIN_TEXT_CONTRAST}:1).`,
    );
  return { ok: problems.length === 0, problems, results };
}
