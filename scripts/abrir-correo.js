/* Abre Gmail (perfil guardado) en Recibidos y abre el correo de Nueve Once, y deja la
 * ventana abierta para revisar/guiar el proceso a mano. Cierra la ventana para terminar. */
const path = require('path');
const { chromium } = require('@playwright/test');
const PROFILE_DIR = path.join(__dirname, '..', 'tests', '.auth', 'gmail-profile');
const opts = {
  headless: false,
  viewport: null,
  args: ['--disable-blink-features=AutomationControlled', '--start-maximized'],
  ignoreDefaultArgs: ['--enable-automation'],
};

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE_DIR, { ...opts, channel: 'chrome' });
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto('https://mail.google.com/mail/u/0/#inbox', { waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.waitForTimeout(4000);
  const row = page.locator('tr.zA', { hasText: 'enlace de acceso' }).first();
  if (await row.count()) {
    await row.click().catch(() => {});
    await page.waitForTimeout(2500);
  }
  console.log('Correo de Nueve Once abierto. Revisa la ventana; cuando termines, ciérrala.');
  await new Promise((resolve) => ctx.on('close', resolve));
  process.exit(0);
})().catch((e) => { console.error('ERR', e); process.exit(1); });
