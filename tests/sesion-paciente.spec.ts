import { test, expect } from './support/fixtures/sesion-paciente';

/**
 * Suite: Sesión del paciente (reusa el login guardado)
 *
 * No hace login: reutiliza el perfil persistente ya autenticado y verifica que la app
 * del paciente abre directo en el dashboard. Sirve para validar el app sin pelear con
 * el correo/Turnstile cada vez. Prerrequisito: haber corrido scripts/login-persistente.js.
 */
const APP = process.env.APP_STAGING_BASE_URL ?? 'https://app.staging.nueveonce.com';

test.describe('Sesión del paciente (reusa login guardado)', () => {
  test('entra ya logueada y ve el dashboard', async ({ page }) => {
    await page.goto(`${APP}/`, { waitUntil: 'domcontentloaded' });

    await expect(
      page.getByRole('heading', { name: /^Hola,/ }),
      'No se ve el dashboard. ¿El perfil tiene sesión viva? Corre: node scripts/login-persistente.js',
    ).toBeVisible({ timeout: 20_000 });

    expect(new URL(page.url()).pathname, 'Debe aterrizar en la raíz, no en /login').toBe('/');
  });
});
