import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: [
      "tests/unit/**/*.test.ts",
      "tests/lib/**/*.test.ts",
      "tests/app/**/*.test.ts",
      "tests/components/**/*.test.tsx",
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
    ],
    globals: true,
    setupFiles: ["./tests/setup.tsx"],
    pool: "forks",
    singleFork: true,
    isolate: false,
    minWorkers: 1,
    maxWorkers: 1,
    testTimeout: 60000,
    hookTimeout: 60000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});