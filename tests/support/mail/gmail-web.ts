import { type BrowserContext, type Page, expect } from '@playwright/test';

/**
 * Abre Gmail (ya logueado vía el perfil persistente), encuentra el correo NUEVO de
 * Nueve Once y da clic en "Ingresar al portal". Devuelve la pestaña del portal que se abre.
 *
 * Frescura: busca el correo **no leído** con el asunto (los de corridas anteriores ya
 * quedaron leídos), así siempre toma el enlace recién enviado y no uno expirado.
 */
export async function openPortalFromGmail(
  context: BrowserContext,
  opts: { subjectIncludes?: string; linkText?: string; timeoutMs?: number } = {},
): Promise<Page> {
  const subjectIncludes = opts.subjectIncludes ?? 'enlace de acceso';
  const linkText = opts.linkText ?? 'Ingresar al portal';
  const timeoutMs = opts.timeoutMs ?? 90_000;

  const query = `is:unread "${subjectIncludes}"`;
  const searchUrl = 'https://mail.google.com/mail/u/0/#search/' + encodeURIComponent(query);

  const gmail = await context.newPage();
  const deadline = Date.now() + timeoutMs;
  let link = gmail.getByRole('link', { name: new RegExp(linkText, 'i') }).first();

  try {
    let found = false;
    while (Date.now() < deadline) {
      await gmail.goto(searchUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await gmail.waitForTimeout(2500);

      const row = gmail.locator('tr.zA').first();
      if (await row.count()) {
        await row.click().catch(() => {});
        await gmail.waitForTimeout(2000);
        link = gmail.getByRole('link', { name: new RegExp(linkText, 'i') }).first();
        if (await link.count()) {
          found = true;
          break;
        }
      }
      await gmail.waitForTimeout(2000);
    }

    if (!found) {
      throw new Error(
        `No llegó un correo nuevo "${subjectIncludes}" a Gmail tras ${timeoutMs} ms. ` +
          '¿La sesión de Gmail sigue viva? Corre: node scripts/login-gmail.js',
      );
    }

    await expect(link).toBeVisible({ timeout: 10_000 });
    const [portal] = await Promise.all([context.waitForEvent('page'), link.click()]);
    await portal.waitForLoadState('domcontentloaded').catch(() => {});
    return portal;
  } finally {
    await gmail.close().catch(() => {});
  }
}
