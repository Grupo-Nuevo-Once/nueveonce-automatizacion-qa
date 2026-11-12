import { test, expect } from '@playwright/test';
import { LoginNueveOncePage, type DocType } from './support/pages/login-nueve-once.page';
import { getMagicLinkFromYopmail } from './support/mail/yopmail';

/**
 * Suite: Login Nueve Once (app del paciente)
 * Happy path del login passwordless por correo (enlace mágico).
 *
 * Cuenta de prueba: AUTOPRUEBAS QA — Cédula Venezolano (V) 7079765
 * Buzón: automatizacionqa1@yopmail.com
 *
 * Datos por variables de entorno (ver .env.example). Valores por defecto
 * puestos para poder correr sin configurar nada en staging.
 */

const BASE_URL = process.env.APP_STAGING_BASE_URL ?? 'https://app.staging.nueveonce.com';
const DOC_TYPE = (process.env.PATIENT_QA_DOC_TYPE ?? 'V') as DocType;
const DOC_NUMBER = process.env.PATIENT_QA_DOC_NUMBER ?? '7079765';
const EMAIL = process.env.PATIENT_QA_EMAIL ?? 'automatizacionqa1@yopmail.com';
const YOPMAIL_INBOX = process.env.YOPMAIL_INBOX ?? EMAIL.split('@')[0];

test.describe('Login Nueve Once — app del paciente', () => {
  test('happy path: ingresa por correo con enlace mágico y llega al dashboard', async ({
    page,
    context,
  }) => {
    const login = new LoginNueveOncePage(page, BASE_URL);

    await test.step('Paso 1 — Identifícate (documento)', async () => {
      await login.goto();
      await login.enterDocument(DOC_TYPE, DOC_NUMBER);
      await login.submitDocument();
    });

    await test.step('Paso 2 — Verifica tu identidad (canal correo + Turnstile)', async () => {
      await login.chooseEmailChannel();
      await login.waitForTurnstile();
      await login.sendMagicLink();
    });

    await test.step('Paso 3 — Confirmación de envío', async () => {
      await expect(login.linkSentHeading).toBeVisible();
    });

    const magicLink = await test.step('Paso 4 — Leer el enlace mágico en Yopmail', async () => {
      const link = await getMagicLinkFromYopmail(context, YOPMAIL_INBOX);
      expect(link, 'Se esperaba un enlace de acceso en Yopmail').toBeTruthy();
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
