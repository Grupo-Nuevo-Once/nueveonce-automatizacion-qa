import { test, expect, gmailProfileExists } from './support/fixtures/gmail-session';
import { LoginNueveOncePage, type DocType } from './support/pages/login-nueve-once.page';
import { openPortalFromGmail, cleanNueveOnceEmails } from './support/mail/gmail-web';

/**
 * Suite: Login Nueve Once (app del paciente) — vía sesión de Gmail
 *
 * Happy path del login passwordless por correo (enlace mágico), leyendo el correo en
 * GMAIL con una sesión guardada. El test:
 *   1. Identifícate por documento.
 *   2. Canal correo -> Turnstile -> "Enviar enlace".
 *   3. Confirmación de envío.
 *   4. Abre Gmail (ya logueado vía perfil persistente), entra al correo NUEVO de Nueve
 *      Once y da clic en "Ingresar al portal".
 *   5. En la pestaña del portal que se abre, valida el dashboard.
 *
 * Prerrequisito: la sesión de Gmail de la cuenta QA guardada una vez con
 *   node scripts/login-gmail.js
 * (no se automatiza el login de Gmail: Google bloquea el navegador automatizado).
 * Si no está, la suite se omite para no romper "Ejecutar todo".
 *
 * Cuenta de prueba: AUTOPRUEBAS QA — Cédula Venezolano (V) 7079765.
 */

const BASE_URL = process.env.APP_STAGING_BASE_URL ?? 'https://app.staging.nueveonce.com';
const DOC_TYPE = (process.env.PATIENT_QA_DOC_TYPE ?? 'V') as DocType;
const DOC_NUMBER = process.env.PATIENT_QA_DOC_NUMBER ?? '7079765';

test.describe('Login Nueve Once — app del paciente (vía Gmail)', () => {
  // Se omite si no hay sesión de Gmail guardada (así no rompe "Ejecutar todo").
  test.skip(
    !gmailProfileExists,
    'Falta la sesión de Gmail. Córrela una vez: node scripts/login-gmail.js',
  );

  test('envía el enlace, abre el correo en Gmail y clic "Ingresar al portal" → dashboard', async ({
    page,
    context,
  }) => {
    test.setTimeout(240_000);

    const login = new LoginNueveOncePage(page, BASE_URL);

    await test.step('Paso 0 — Cerrar sesión previa de Nueve Once (el perfil comparte con Gmail)', async () => {
      // El perfil de Gmail puede traer una sesión de Nueve Once ya iniciada; la limpiamos
      // (solo el localStorage del origen del app, NO el de Gmail) para probar el login real.
      await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await page
        .evaluate(() => {
          try {
            localStorage.clear();
            sessionStorage.clear();
          } catch {
            /* ignore */
          }
        })
        .catch(() => {});
      await context.clearCookies({ domain: 'app.staging.nueveonce.com' }).catch(() => {});
    });

    await test.step('Paso 0.5 — Borrar correos viejos de Nueve Once en Gmail', async () => {
      // Deja el buzón limpio: tras el envío quedará exactamente un correo nuevo.
      await cleanNueveOnceEmails(context);
    });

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

    const portal = await test.step('Paso 4 — Abrir Gmail y clic "Ingresar al portal"', async () => {
      return openPortalFromGmail(context);
    });

    await test.step('Paso 5 — Validar el dashboard en la pestaña del portal', async () => {
      const portalPage = new LoginNueveOncePage(portal, BASE_URL);
      await expect(portalPage.dashboardGreeting).toBeVisible({ timeout: 30_000 });
      expect(new URL(portal.url()).pathname, 'Debe aterrizar logueado, no en /login').not.toContain(
        '/login',
      );
      expect(
        await portalPage.hasActiveSession(),
        'Se esperaba sesión de Supabase en localStorage',
      ).toBe(true);
    });

    await test.step('Paso 6 — Dejar la app visible un momento', async () => {
      // Pausa final para poder ver la app ya logueada antes de que cierre.
      // Ajusta la duración con VIEW_PAUSE_MS (ms); 0 la desactiva.
      const pauseMs = Number(process.env.VIEW_PAUSE_MS ?? 8000);
      await portal.bringToFront().catch(() => {});
      if (pauseMs > 0) await portal.waitForTimeout(pauseMs);
    });
  });
});
