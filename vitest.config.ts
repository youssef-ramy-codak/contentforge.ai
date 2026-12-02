import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // jsdom is selected per-file via the @vitest-environment pragma (component tests)
    include: ["scripts/**/*.test.ts", "scripts/**/*.test.tsx"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
