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
    // Informe de cobertura (`npm run test:cobertura`): qué parte del código ejecutan las pruebas. Mide la lógica
    // (src/lib) y las API (src/app/api); las pantallas se prueban aparte con Playwright (tests/e2e).
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.js", "src/app/api/**/*.js"],
      reporter: ["text-summary", "text", "html"],
      reportsDirectory: "coverage",
    },
  },
});
