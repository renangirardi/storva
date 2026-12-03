import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
    coverage: {
      provider: "v8",
      include: ["lib/**", "app/**", "components/**", "hooks/**"],
      exclude: ["**/*.test.{ts,tsx}", "app/sw.ts"],
      // Testing/QA Guild: the 80% line threshold applies to /lib only. It
      // ratchets upward (Ops/Infra Guild, "Regression gates"), in whole points:
      // the exact figure may differ between Node versions.
      thresholds: {
        autoUpdate: (newThreshold) => Math.floor(newThreshold),
        "lib/**": { lines: 99 },
      },
    },
  },
});
