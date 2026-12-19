import { defineConfig } from "@playwright/test";

// Usa a Chromium do Playwright já instalada na máquina (o Chrome e o Edge headless estão quebrados aqui).
export default defineConfig({
  testDir: "testes/e2e",
  use: { baseURL: "http://localhost:5182" },
  webServer: { command: "npm run dev", url: "http://localhost:5182", reuseExistingServer: true },
  projects: [
    { name: "computador", use: { viewport: { width: 1440, height: 900 } } },
    { name: "celular", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
