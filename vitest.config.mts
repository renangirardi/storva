import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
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
      // Testing/QA Guild: the 80% line threshold applies to /lib only.
      thresholds: {
        "lib/**": { lines: 80 },
      },
    },
  },
});
