import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/unitarias/**/*.test.js", "tests/integracion/**/*.test.js"],
    hookTimeout: 120000,
    testTimeout: 30000,
  },
});
