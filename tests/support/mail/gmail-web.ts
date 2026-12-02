import { type BrowserContext, type Page } from '@playwright/test';

/**
 * Borra de Gmail los correos de Nueve Once ANTES de pedir uno nuevo, para que después
 * del envío quede exactamente UNO (sin hilos agrupados ni enlaces viejos expirados).
 * Devuelve cuántas conversaciones borró. En Gmail en español el botón es "Borrar".
 */
export async function cleanNueveOnceEmails(
  context: BrowserContext,
  opts: { subjectIncludes?: string; maxRounds?: number } = {},
): Promise<number> {
  const subjectIncludes = opts.subjectIncludes ?? 'enlace de acceso';
  const maxRounds = opts.maxRounds ?? 6;
  const searchUrl =
    'https://mail.google.com/mail/u/0/#search/' + encodeURIComponent(`"${subjectIncludes}"`);

  const gmail = await context.newPage();
  let total = 0;
  try {
    for (let round = 0; round < maxRounds; round++) {
      await gmail.goto(searchUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await gmail.waitForTimeout(2500);

      const rows = await gmail.locator('tr.zA').count();
      if (rows === 0) break; // buzón ya limpio

      // Seleccionar TODO de una vez (checkbox maestro), en vez de borrar de a uno.
      const selectAll = gmail.locator('[aria-label="Seleccionar"]').first();
      if ((await selectAll.count()) === 0) break;
      await selectAll.click().catch(() => {});
      await gmail.waitForTimeout(1200);

      // Si Gmail ofrece "Seleccionar todas las conversaciones que coinciden…", úsalo.
      const matchAll = gmail
        .getByText(/Seleccionar (las\s+\d+|todas).*(conversaciones|coinciden)/i)
        .first();
      if (await matchAll.count()) {
        await matchAll.click().catch(() => {});
        await gmail.waitForTimeout(800);
      }

      // Botón "Borrar" (exacto; distinto de "Borrar búsqueda").
      const del = gmail.locator('[aria-label="Borrar"]').first();
      if ((await del.count()) === 0) break;
      await del.click().catch(() => {});
      await gmail.waitForTimeout(2000);
      total += rows;
    }
  } finally {
    await gmail.close().catch(() => {});
  }
  return total;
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
  // texto. Usamos .last(): si el correo quedara agrupado en un hilo, el mensaje más nuevo
  // (enlace fresco) va abajo; .first() tomaría el viejo (expirado).
  let link = gmail.locator('a', { hasText: linkText }).last();

  try {
    let found = false;
    while (Date.now() < deadline) {
      await gmail.goto(inboxUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await gmail.waitForTimeout(3000);

      const row = gmail.locator('tr.zA', { hasText: subjectIncludes }).first();
      if (await row.count()) {
        await row.click().catch(() => {});
        await gmail.waitForTimeout(2000);
        link = gmail.locator('a', { hasText: linkText }).last();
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
