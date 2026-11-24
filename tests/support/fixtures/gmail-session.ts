import { test as base, expect, chromium, type BrowserContext, type Page } from '@playwright/test';
import path from 'path';
import fs from 'fs';

/**
 * Fixture que REUTILIZA la sesión de Gmail guardada en un perfil persistente propio
 * (tests/.auth/gmail-profile), creada una vez a mano con:  node scripts/login-gmail.js
 *
 * Así el test puede abrir Gmail ya logueado (sin escribir la contraseña: Google bloquea
 * el login automático) para leer el correo de Nueve Once y dar clic en "Ingresar al portal".
 *
 * El perfil de Gmail NO tiene sesión de Nueve Once, así que el login del paciente arranca
 * limpio (documento -> correo -> Turnstile) en cada corrida.
 */
const PROFILE_DIR = path.join(__dirname, '..', '..', '.auth', 'gmail-profile');
const headless = (process.env.HEADLESS ?? 'true') !== 'false';

/** true si el perfil de Gmail ya existe (se corrió login-gmail.js). */
export const gmailProfileExists = fs.existsSync(PROFILE_DIR);

export const test = base.extend<{ context: BrowserContext; page: Page }>({
  context: async ({}, use) => {
    const opts = {
      headless,
      args: ['--disable-blink-features=AutomationControlled'],
      ignoreDefaultArgs: ['--enable-automation'],
    };
    // Siempre Chrome real (sin fallback a Chromium, que resetea el perfil por downgrade).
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
