import { test as base, expect, chromium, type BrowserContext, type Page } from '@playwright/test';
import path from 'path';

/**
 * Fixture que REUTILIZA el perfil persistente del paciente (ya logueado) en vez de
 * hacer el login por enlace mágico en cada corrida.
 *
 * El perfil se crea UNA vez con:   node scripts/login-persistente.js
 * y se guarda en tests/.auth/patient-profile (ignorado por git). Como es un perfil
 * persistente, cada corrida refresca y guarda el token de Supabase, así que la sesión
 * se mantiene sola hasta que caduque (ahí se vuelve a correr login-persistente.js).
 */
const PROFILE_DIR = path.join(__dirname, '..', '..', '.auth', 'patient-profile');
// staging bloquea headless; respetamos HEADLESS=false del .env (igual que playwright.config).
const headless = (process.env.HEADLESS ?? 'true') !== 'false';

export const test = base.extend<{ context: BrowserContext; page: Page }>({
  context: async ({}, use) => {
    // Nota: sin `viewport: null` a propósito. Bajo el test runner, Playwright mezcla
    // las opciones del dispositivo (que incluyen deviceScaleFactor) y `viewport: null`
    // choca con eso. Dejamos que use el viewport del dispositivo.
    const opts = {
      headless,
      args: ['--disable-blink-features=AutomationControlled'],
      ignoreDefaultArgs: ['--enable-automation'],
    };
    // Siempre Chrome real: el perfil se crea con Chrome, y abrirlo con otro navegador
    // (p.ej. el Chromium de Playwright) dispara la protección de downgrade de Chrome y
    // RESETEA el perfil (se pierde la sesión). Por eso no hay fallback a Chromium.
    const ctx = await chromium.launchPersistentContext(PROFILE_DIR, { ...opts, channel: 'chrome' });
    await use(ctx);
    await ctx.close();
  },
  page: async ({ context }, use) => {
    const page = context.pages()[0] ?? (await context.newPage());
    await use(page);
  },
});

export { expect };
