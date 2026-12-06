import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // `npm run test:coverage`. Thresholds sit just under the measured numbers, so coverage can't quietly drop.
    // The UI (components/, app/) is covered by the Playwright suite instead.
    coverage: {
      provider: "v8",
      include: ["lib/**"],
      reporter: ["text-summary", "text", "html"],
      thresholds: { statements: 80, branches: 68, functions: 76, lines: 82 },
    },
  },
});
