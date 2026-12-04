import { defineConfig, devices } from "@playwright/test";

// E2E contra un build de producción propio en el puerto 3100 (carpeta .next-e2e),
// independiente del dev server. Tests en e2e/.
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3100",
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /portal.*\.spec\.ts/ },
  ],
  webServer: {
    command: "npx next build && npx next start -p 3100",
    url: "http://localhost:3100/login",
    env: { NEXT_DIST_DIR: ".next-e2e" },
    // Siempre un build fresco: reutilizar un server viejo en 3100 testea código desactualizado.
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
