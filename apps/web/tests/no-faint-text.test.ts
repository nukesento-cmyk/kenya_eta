import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// `--color-muted` is a background/border colour and is nearly invisible as
// text. Secondary text must use `--color-muted-fg`. This test finds any
// regression in the source.
const SRC = join(__dirname, "..", "src");
const FAINT = /text-\[var\(--color-muted\)\]/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

describe("readable text", () => {
  it("never uses the muted background colour for text", () => {
    const offenders = files(SRC)
      .filter((f) => FAINT.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(offenders, "use text-[var(--color-muted-fg)] for secondary text").toEqual([]);
  });
});
