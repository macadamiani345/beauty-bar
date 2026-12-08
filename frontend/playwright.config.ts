import { defineConfig, devices } from '@playwright/test';

const CI = !!process.env.CI;

/**
 * Tests e2e del flujo de compra contra el backend real (catálogo de la base
 * local). Mercado Pago se simula en cada test: nunca se crea un pago real.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  reporter: CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    // En local se usa el Chrome instalado; en CI, el Chromium de Playwright.
    channel: CI ? undefined : 'chrome',
    trace: CI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    // El video necesita ffmpeg: se graba solo en CI, donde se instala.
    video: CI ? 'retain-on-failure' : 'off',
    locale: 'es-AR',
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    // Con el menú desplegable y las áreas táctiles de celular.
    { name: 'celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      // Si el backend ya está corriendo (npm run start:dev), se reutiliza.
      command: CI
        ? 'npm run start:prod --prefix ../backend'
        : 'npm run start:dev --prefix ../backend',
      url: 'http://localhost:3000',
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
    {
      command: 'npm run dev -- --port 5173 --strictPort',
      url: 'http://localhost:5173',
      reuseExistingServer: !CI,
    },
  ],
});
