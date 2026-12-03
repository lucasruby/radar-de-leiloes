import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    pool: "threads",
    singleThread: true,
    include: [
      "tests/unit/**/*.test.ts",
      "tests/lib/**/*.test.ts",
      "tests/app/**/*.test.ts",
      "src/**/*.test.ts",
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
