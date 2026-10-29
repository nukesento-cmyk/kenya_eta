"use client";

import { useState } from "react";
import {
  CONTRAST_CHECKS,
  THEME_TOKENS,
  checkTheme,
  type ThemeColors,
  type ThemeKey,
} from "@/lib/theme-tokens";
import { MIN_TEXT_CONTRAST } from "@/lib/contrast";
import { resetThemeAction, saveThemeAction } from "./actions";

const HEX = /^#[0-9a-fA-F]{6}$/;

export function ThemeEditor({
  current,
  defaults,
}: {
  current: ThemeColors;
  defaults: ThemeColors;
}) {
  const [colors, setColors] = useState<ThemeColors>(current);
  const set = (key: ThemeKey, value: string) => setColors((c) => ({ ...c, [key]: value }));
  const check = checkTheme(colors);
  const valid = THEME_TOKENS.every((t) => HEX.test(colors[t.key]));
  // Preview only with valid colours, so a half-typed value doesn't flash.
  const p = valid ? colors : current;

  return (
    <div className="grid lg:grid-cols-2 gap-8">
      <form action={saveThemeAction} className="space-y-5">
        {THEME_TOKENS.map((t) => {
          const changed = colors[t.key].toLowerCase() !== defaults[t.key].toLowerCase();
          return (
            <div key={t.key} className="space-y-1">
              <label htmlFor={`c-${t.key}`} className="block text-sm font-medium">
                {t.label}
              </label>
              <p className="text-xs text-[var(--color-muted-fg)]">{t.hint}</p>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label={`${t.label} colour picker`}
                  value={HEX.test(colors[t.key]) ? colors[t.key] : "#000000"}
                  onChange={(e) => set(t.key, e.target.value)}
                  className="h-9 w-12 rounded border border-[var(--color-muted)] bg-white"
                />
                <input
                  id={`c-${t.key}`}
                  name={t.key}
                  value={colors[t.key]}
                  onChange={(e) => set(t.key, e.target.value)}
                  pattern="#[0-9a-fA-F]{6}"
                  required
                  spellCheck={false}
                  className="w-28 px-2 py-1.5 rounded-md border border-[var(--color-muted-fg)] font-mono text-sm bg-white"
                />
                {changed && (
                  <button
                    type="button"
                    onClick={() => set(t.key, defaults[t.key])}
                    className="text-xs underline"
                  >
                    Use default ({defaults[t.key]})
                  </button>
                )}
              </div>
            </div>
          );
        })}

        <section aria-label="Readability checks" className="space-y-1 text-sm">
          <h2 className="font-semibold">Readability</h2>
          {valid ? (
            CONTRAST_CHECKS.map((c) => {
              const r = check.results.find((x) => x.text === c.text && x.on === c.on);
              return (
                <p key={c.label} className={r?.pass ? "text-green-700" : "text-red-700"}>
                  {r?.pass ? "✓" : "✗"} {c.label}: {r?.ratio.toFixed(1)}:1
                  {!r?.pass && ` — needs at least ${MIN_TEXT_CONTRAST}:1`}
                </p>
              );
            })
          ) : (
            <p className="text-red-700">Every colour must look like #1e3a5f.</p>
          )}
        </section>

        <div className="flex flex-wrap gap-3">
          <button
            disabled={!check.ok}
            className="px-4 py-2 rounded-md bg-[var(--color-primary)] text-[var(--color-primary-fg)] font-medium disabled:opacity-50"
          >
            Save colours
          </button>
          <button
            type="button"
            onClick={() => setColors(current)}
            className="px-4 py-2 rounded-md border border-[var(--color-muted-fg)]"
          >
            Undo changes
          </button>
        </div>
        {!check.ok && valid && (
          <p className="text-xs text-red-700">Fix the readability problems above to save.</p>
        )}
      </form>

      <div className="space-y-3">
        <h2 className="font-semibold text-sm">Preview</h2>
        <div
          data-testid="theme-preview"
          className="rounded-lg border p-6 space-y-4"
          style={{ background: p.background, color: p.foreground, borderColor: p.muted }}
        >
          <div>
            <p className="text-xl font-semibold">Case 3f9a2c1e</p>
            <p className="text-sm" style={{ color: p.mutedForeground }}>
              Guided self-service · updated 2 hours ago
            </p>
          </div>
          <p className="text-sm">
            Your information has been checked. Sign in for the steps to submit on the
            official portal.
          </p>
          <table className="w-full text-sm">
            <tbody>
              <tr style={{ borderBottom: `1px solid ${p.muted}` }}>
                <td className="py-2">Service fee</td>
                <td className="py-2 text-right">KES 2,500.00</td>
              </tr>
              <tr style={{ background: p.muted }}>
                <td className="py-2 px-1">Government fee</td>
                <td className="py-2 px-1 text-right" style={{ color: p.mutedForeground }}>
                  Not included
                </td>
              </tr>
            </tbody>
          </table>
          <div className="flex items-center gap-3">
            <span
              className="px-4 py-2 rounded-md text-sm font-medium"
              style={{ background: p.primary, color: p.primaryForeground }}
            >
              Continue to payment
            </span>
            <span className="text-sm underline" style={{ color: p.primary }}>
              Back to your case
            </span>
            <span className="h-3 w-3 rounded-full" style={{ background: p.accent }} />
          </div>
          <p className="text-xs" style={{ color: p.mutedForeground }}>
            Links expire after 5 minutes. Reload for new ones.
          </p>
        </div>

        <form action={resetThemeAction}>
          <button className="text-sm underline">Reset all colours to the brand defaults</button>
        </form>
      </div>
    </div>
  );
}
