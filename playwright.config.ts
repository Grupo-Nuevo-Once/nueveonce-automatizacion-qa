import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';

dotenv.config();

/**
 * Ralentiza cada acción (en ms) para poder seguir la ejecución visible.
 * Configurable con SLOW_MO en .env. 0 = sin retardo (velocidad normal).
 */
const SLOW_MO = Number(process.env.SLOW_MO ?? 1000);

/**
 * Configuración de Playwright para la automatización de SIGNO (Nueve Once).
 * El objetivo (BASE_URL) y las credenciales se leen de .env.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [
    ['line'],
    [
      'allure-playwright',
      {
        resultsDir: 'allure-results',
        detail: true,
        suiteTitle: true,
        environmentInfo: {
          Target: process.env.BASE_URL || 'https://signo.staging.nueveonce.com',
          Framework: 'Playwright',
          Node: process.version,
        },
      },
    ],
  ],
  use: {
    baseURL: process.env.BASE_URL || 'https://signo.staging.nueveonce.com',
    headless: (process.env.HEADLESS ?? 'true') !== 'false',
    // Retardo entre acciones para ver la ejecución con calma (ajusta SLOW_MO en .env).
    launchOptions: { slowMo: SLOW_MO },
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    ignoreHTTPSErrors: true,
    // SIGNO pide "Acceso a la red local" (Local Network Access) al cargar. Concedemos
    // ese permiso de antemano —equivale a pulsar "Permitir"— para que la automatización
    // no se quede esperando el diálogo y entre sola en cada corrida.
    permissions: ['local-network-access'],
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
