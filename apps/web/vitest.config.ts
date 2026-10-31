import { configDefaults, defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    // Plain Node by default: the unit tests are logic only, and setting up a
    // browser page (jsdom) for every file was most of the run time. A test
    // that renders components opts in with this comment on its first line:
    //   // @vitest-environment jsdom
    environment: "node",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    // e2e/ holds Playwright tests; they run with `pnpm test:e2e`, not Vitest.
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
});
