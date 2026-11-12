import { type BrowserContext, type FrameLocator } from '@playwright/test';

/**
 * Helper para leer correos de Yopmail (buzón público, sin contraseña) y extraer
 * un enlace. Pensado para el enlace mágico de acceso de Nueve Once.
 *
 * Yopmail usa iframes:
 *   #ifinbox -> lista de correos (cada correo es un ".m")
 *   #ifmail  -> contenido del correo seleccionado
 *
 * El buzón es el usuario del correo: automatizacionqa1@yopmail.com -> "automatizacionqa1".
 */

export interface YopmailLinkOptions {
  /** Usuario del buzón, p.ej. "automatizacionqa1". */
  inbox: string;
  /** Texto que debe contener el asunto del correo buscado. */
  subjectIncludes?: string;
  /** Texto que debe contener el enlace (texto del botón/anchor). */
  linkTextIncludes?: string;
  /** Tiempo máximo de espera a que llegue el correo (ms). */
  timeoutMs?: number;
}

/**
 * Abre Yopmail en una pestaña nueva del mismo contexto, espera el correo más
 * reciente que coincida con el asunto y devuelve el href del enlace pedido.
 */
export async function getLinkFromYopmail(
  context: BrowserContext,
  opts: YopmailLinkOptions,
): Promise<string> {
  const {
    inbox,
    subjectIncludes = 'enlace de acceso',
    linkTextIncludes = 'Ingresar al portal',
    timeoutMs = 60_000,
  } = opts;

  const page = await context.newPage();
  try {
    await page.goto(`https://yopmail.com/?login=${encodeURIComponent(inbox)}`, {
      waitUntil: 'domcontentloaded',
    });
    await dismissYopmailConsent(page);

    const inboxFrame = page.frameLocator('#ifinbox');
    const mailFrame = page.frameLocator('#ifmail');
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
      // Refrescar la bandeja (botón de refresco o recarga como respaldo).
      await refreshInbox(page);

      // El correo más reciente aparece primero. Filtramos por asunto.
      const message = inboxFrame.locator('.m', { hasText: subjectIncludes }).first();

      if ((await message.count()) > 0) {
        await message.click().catch(() => {});
        const href = await readLinkHref(mailFrame, linkTextIncludes);
        if (href) return href;
      }

      await page.waitForTimeout(2_000);
    }

    throw new Error(
      `No se encontró el enlace "${linkTextIncludes}" en Yopmail (buzón "${inbox}", asunto ~ "${subjectIncludes}") tras ${timeoutMs} ms.`,
    );
  } finally {
    await page.close();
  }
}

/** Atajo específico para el enlace mágico de login de Nueve Once. */
export function getMagicLinkFromYopmail(
  context: BrowserContext,
  inbox: string,
  timeoutMs = 60_000,
): Promise<string> {
  return getLinkFromYopmail(context, {
    inbox,
    subjectIncludes: 'enlace de acceso',
    linkTextIncludes: 'Ingresar al portal',
    timeoutMs,
  });
}

// ---------------------------------------------------------------------------

async function readLinkHref(
  mailFrame: FrameLocator,
  linkTextIncludes: string,
): Promise<string | null> {
  const byText = mailFrame.getByRole('link', {
    name: new RegExp(escapeRegExp(linkTextIncludes), 'i'),
  }).first();

  if ((await byText.count()) > 0) {
    const href = await byText.getAttribute('href').catch(() => null);
    if (href) return href;
  }

  // Respaldo: primer enlace del correo que apunte a un dominio de Nueve Once.
  const anchors = mailFrame.locator('a[href*="nueveonce"]').first();
  if ((await anchors.count()) > 0) {
    return anchors.getAttribute('href').catch(() => null);
  }
  return null;
}

async function refreshInbox(page: import('@playwright/test').Page): Promise<void> {
  const refreshBtn = page.locator('#refresh');
  if ((await refreshBtn.count()) > 0) {
    await refreshBtn.click().catch(() => {});
    return;
  }
  // Respaldo si cambia el id del botón de refresco.
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
}

/** Cierra un posible banner de consentimiento de Yopmail/Google (best-effort). */
async function dismissYopmailConsent(page: import('@playwright/test').Page): Promise<void> {
  const candidates = [
    page.getByRole('button', { name: /^(Aceptar|Acepto|Consent|Consentir|I agree|Aceptar todo)/i }),
    page.locator('button:has-text("Aceptar")'),
  ];
  for (const c of candidates) {
    if (await c.first().isVisible().catch(() => false)) {
      await c.first().click().catch(() => {});
      await page.waitForTimeout(500);
      return;
    }
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
