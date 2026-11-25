import { type BrowserContext, type Page } from '@playwright/test';

/**
 * Borra de Gmail los correos de Nueve Once ANTES de pedir uno nuevo, para que después
 * del envío quede exactamente UNO (sin hilos agrupados ni enlaces viejos expirados).
 * Devuelve cuántas conversaciones borró. En Gmail en español el botón es "Borrar".
 */
export async function cleanNueveOnceEmails(
  context: BrowserContext,
  opts: { subjectIncludes?: string; maxThreads?: number } = {},
): Promise<number> {
  const subjectIncludes = opts.subjectIncludes ?? 'enlace de acceso';
  const maxThreads = opts.maxThreads ?? 8;
  const searchUrl =
    'https://mail.google.com/mail/u/0/#search/' + encodeURIComponent(`"${subjectIncludes}"`);

  const gmail = await context.newPage();
  let deleted = 0;
  try {
    for (let i = 0; i < maxThreads; i++) {
      await gmail.goto(searchUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await gmail.waitForTimeout(2000);

      const row = gmail.locator('tr.zA').first();
      if ((await row.count()) === 0) break; // ya no quedan

      await row.click().catch(() => {});
      await gmail.waitForTimeout(1500);

      const del = gmail.getByRole('button', { name: 'Borrar' }).first();
      if ((await del.count()) === 0) break;
      await del.click().catch(() => {});
      await gmail.waitForTimeout(1500);
      deleted++;
    }
  } finally {
    await gmail.close().catch(() => {});
  }
  return deleted;
}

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
  const timeoutMs = opts.timeoutMs ?? 120_000;

  // Bandeja EN VIVO (#inbox): el correo recién llegado aparece al instante (push), sin el
  // lag de indexación de la búsqueda. Como el buzón se limpió antes del envío, el único
  // correo de Nueve Once en Recibidos es el fresco.
  const inboxUrl = 'https://mail.google.com/mail/u/0/#inbox';

  const gmail = await context.newPage();
  const deadline = Date.now() + timeoutMs;
  // Gmail no siempre expone el botón con rol "link" accesible; lo buscamos por el <a> y su
  // texto, que es lo que sí encuentra Playwright de forma fiable.
  let link = gmail.locator('a', { hasText: linkText }).first();

  try {
    let found = false;
    while (Date.now() < deadline) {
      await gmail.goto(inboxUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await gmail.waitForTimeout(3000);

      const row = gmail.locator('tr.zA', { hasText: subjectIncludes }).first();
      if (await row.count()) {
        await row.click().catch(() => {});
        await gmail.waitForTimeout(2000);
        link = gmail.locator('a', { hasText: linkText }).first();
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

    // Seguimos el enlace "Ingresar al portal" por su href (el <a> a veces no queda "visible"
    // para click en el render de Gmail). Es el mismo redirector que al dar clic -> portal.
    const href = await link.getAttribute('href');
    if (!href) throw new Error('El enlace "Ingresar al portal" no tiene href.');
    const portal = await context.newPage();
    await portal.goto(href, { waitUntil: 'domcontentloaded' }).catch(() => {});
    return portal;
  } finally {
    await gmail.close().catch(() => {});
  }
}
