import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
// export default defineConfig({ plugins: [react()], test: { environment: 'jsdom' } });

// import { defineConfig } from "vitest/config";
// import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    // e2e/ holds Playwright tests; they run with `pnpm test:e2e`, not Vitest.
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
});