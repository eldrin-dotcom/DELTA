import { defineConfig } from "vitest/config";
import os from "node:os";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      reportsDirectory: path.join(os.tmpdir(), "system-2027-coverage"),
      reporter: ["text"],
      include: ["src/lib/game/**/*.ts"],
      exclude: ["src/lib/game/__tests__/**", "src/lib/game/types.ts"],
      thresholds: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
  },
});
