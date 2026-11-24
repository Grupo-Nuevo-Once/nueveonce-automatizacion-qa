import { test, expect } from '@playwright/test';
import { LoginNueveOncePage, type DocType } from './support/pages/login-nueve-once.page';
import { readMagicLink } from './support/mail/read-magic-link';

/**
 * Suite: Login Nueve Once (app del paciente)
 * Happy path del login passwordless por correo (enlace mágico).
 *
 * Cuenta de prueba: AUTOPRUEBAS QA — Cédula Venezolano (V) 7079765
 * Buzón: el correo registrado para esa cédula en staging. El enlace mágico se lee
 * por API (Mailsac), no por web: Yopmail dejó de servir para automatización cuando
 * puso un reto interactivo de Cloudflare frente a la bandeja.
 *
 * Datos por variables de entorno (ver .env.example). PATIENT_QA_EMAIL debe coincidir
 * con el correo que la cuenta QA tiene registrado en staging (dominio del proveedor
 * de API, p.ej. mailsac.com), y MAIL_API_KEY va solo en el .env local.
 */

const BASE_URL = process.env.APP_STAGING_BASE_URL ?? 'https://app.staging.nueveonce.com';
const DOC_TYPE = (process.env.PATIENT_QA_DOC_TYPE ?? 'V') as DocType;
const DOC_NUMBER = process.env.PATIENT_QA_DOC_NUMBER ?? '7079765';
const EMAIL = process.env.PATIENT_QA_EMAIL ?? 'automatizacionqa1@mailsac.com';

test.describe('Login Nueve Once — app del paciente', () => {
  // Se omite salvo RUN_LOGIN_EMAIL=1: necesita un buzón legible (MAIL_API_KEY de Mailsac o
  // GMAIL_APP_PASSWORD) y que la cuenta QA tenga ese correo registrado en staging. Así no
  // rompe "Ejecutar todo" mientras no haya buzón (ni siquiera abre el navegador).
  test.skip(
    process.env.RUN_LOGIN_EMAIL !== '1',
    'Requiere buzón de correo configurado. Corre con RUN_LOGIN_EMAIL=1.',
  );

  test('happy path: ingresa por correo con enlace mágico y llega al dashboard', async ({
    page,
  }) => {
    // El flujo de enlace mágico es largo: Turnstile + envío + espera/lectura del
    // correo por API. Timeout propio (sin tocar el de 60 s de las suites de SIGNO).
    test.setTimeout(180_000);

    const login = new LoginNueveOncePage(page, BASE_URL);
    let sentAt = new Date();

    await test.step('Paso 1 — Identifícate (documento)', async () => {
      await login.goto();
      await login.enterDocument(DOC_TYPE, DOC_NUMBER);
      await login.submitDocument();
    });

    await test.step('Paso 2 — Verifica tu identidad (canal correo + Turnstile)', async () => {
      await login.chooseEmailChannel();
      await login.waitForTurnstile();
      sentAt = new Date(); // marca para no leer enlaces mágicos de corridas anteriores
      await login.sendMagicLink();
    });

    await test.step('Paso 3 — Confirmación de envío', async () => {
      await expect(login.linkSentHeading).toBeVisible();
    });

    const magicLink = await test.step('Paso 4 — Leer el enlace mágico del correo', async () => {
      const link = await readMagicLink(EMAIL, sentAt);
      expect(link, 'Se esperaba un enlace de acceso en el buzón').toBeTruthy();
      return link;
    });

    await test.step('Paso 5 — Abrir el enlace y validar el dashboard', async () => {
      await login.openMagicLink(magicLink);

      // Aserciones del happy path:
      await expect(login.dashboardGreeting).toBeVisible();
      expect(new URL(page.url()).pathname, 'Debe aterrizar en la raíz, no en /login').toBe('/');
      expect(await login.hasActiveSession(), 'Se esperaba sesión de Supabase en localStorage').toBe(
        true,
      );
    });
  });
});
