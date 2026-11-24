/**
 * Verifica si el perfil persistente quedó con sesión iniciada en Nueve Once.
 * Abre una ventana rápida con el mismo perfil, va a la raíz del app y revisa:
 *  - si hay token de Supabase en localStorage (sb-...-auth-token)
 *  - en qué ruta aterriza (/ = logueado, /login = sin sesión)
 *  - si se ve el saludo del dashboard
 * Luego cierra sola.
 */
const path = require('path');
const { chromium } = require('@playwright/test');
require('dotenv').config();

const PROFILE_DIR = path.join(__dirname, '..', 'tests', '.auth', 'patient-profile');
const APP = process.env.APP_STAGING_BASE_URL || 'https://app.staging.nueveonce.com';
const opts = {
  headless: false,
  viewport: null,
  args: ['--disable-blink-features=AutomationControlled'],
  ignoreDefaultArgs: ['--enable-automation'],
};

(async () => {
  // Siempre Chrome real (sin fallback a Chromium, que resetea el perfil por downgrade).
  const ctx = await chromium.launchPersistentContext(PROFILE_DIR, { ...opts, channel: 'chrome' });
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto(`${APP}/`, { waitUntil: 'domcontentloaded' }).catch((e) => console.log('GOTO_ERR', e.message));
  await page.waitForTimeout(4000);

  const info = await page
    .evaluate(() => ({
      url: location.href,
      path: location.pathname,
      hasAuth: Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k)),
      authKeys: Object.keys(localStorage).filter((k) => /^sb-/.test(k)),
    }))
    .catch((e) => ({ error: e.message }));
  console.log('RESULT', JSON.stringify(info));

  let greeting = false;
  try {
    greeting = await page.getByRole('heading', { name: /^Hola,/ }).first().isVisible({ timeout: 3000 });
  } catch {
    greeting = false;
  }
  console.log('DASHBOARD_GREETING', greeting);

  await ctx.close();
  process.exit(0);
})().catch((e) => {
  console.error('ERR', e);
  process.exit(1);
});
