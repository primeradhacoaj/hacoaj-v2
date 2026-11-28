import { defineConfig, devices } from "@playwright/test";

const PUERTO = 3100;
const URL_BASE = `http://127.0.0.1:${PUERTO}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: URL_BASE, trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next build && npx next start -p ${PUERTO} -H 127.0.0.1`,
    url: `${URL_BASE}/login`,
    reuseExistingServer: false,
    timeout: 300000,
    // Supabase apunta a una dirección inexistente: estas pruebas nunca pueden tocar la base real.
    env: {
      NEXT_DIST_DIR: ".next-e2e",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54399",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "clave-de-prueba",
    },
  },
});
