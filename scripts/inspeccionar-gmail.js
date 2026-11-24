/* Diagnóstico: ¿quedó Gmail logueado? ¿cómo se ve el correo y el botón "Ingresar al portal"? */
const path = require('path');
const { chromium } = require('@playwright/test');

const PROFILE_DIR = path.join(__dirname, '..', 'tests', '.auth', 'gmail-profile');
const opts = {
  headless: false,
  viewport: null,
  args: ['--disable-blink-features=AutomationControlled'],
  ignoreDefaultArgs: ['--enable-automation'],
};

(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE_DIR, { ...opts, channel: 'chrome' });
  const page = ctx.pages()[0] || (await ctx.newPage());

  await page.goto('https://mail.google.com/mail/u/0/', { waitUntil: 'domcontentloaded' }).catch((e) => console.log('GOTO_ERR', e.message));
  await page.waitForTimeout(7000);
  console.log('URL_AFTER_LOAD', page.url());
  const loggedIn = /mail\.google\.com\/mail/.test(page.url()) && !/accounts\.google\.com|signin|ServiceLogin/.test(page.url());
  console.log('LOGGED_IN', loggedIn);
  if (!loggedIn) {
    console.log('NOT_LOGGED_IN_OR_BLOCKED');
    await ctx.close();
    process.exit(0);
  }

  await page
    .goto('https://mail.google.com/mail/u/0/#search/ingresar+al+portal+OR+enlace+de+acceso', { waitUntil: 'domcontentloaded' })
    .catch(() => {});
  await page.waitForTimeout(5000);

  const rows = await page
    .evaluate(() => {
      const out = [];
      document.querySelectorAll('tr.zA, [role="row"]').forEach((r, i) => {
        if (i < 8) out.push((r.innerText || '').slice(0, 120).replace(/\n/g, ' | '));
      });
      return out;
    })
    .catch((e) => ['ROWS_ERR ' + e.message]);
  console.log('ROWS', JSON.stringify(rows, null, 1));

  const firstRow = page.locator('tr.zA, [role="row"]').first();
  if (await firstRow.count()) {
    await firstRow.click().catch(() => {});
    await page.waitForTimeout(4000);
  }

  const links = await page
    .evaluate(() => {
      const out = [];
      document.querySelectorAll('a[href]').forEach((a) => {
        const t = (a.innerText || a.textContent || '').trim();
        if (/portal|ingresar|acceso|nueveonce/i.test(t) || /nueveonce|supabase|verify|token|magic/i.test(a.href)) {
          out.push({ text: t.slice(0, 50), href: a.href.slice(0, 140) });
        }
      });
      return out.slice(0, 15);
    })
    .catch((e) => [{ err: e.message }]);
  console.log('LINKS', JSON.stringify(links, null, 1));

  await ctx.close();
  process.exit(0);
})().catch((e) => {
  console.error('ERR', e);
  process.exit(1);
});
