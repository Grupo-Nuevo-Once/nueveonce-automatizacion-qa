import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { AtencionesPage } from './support/pages/atenciones.page';
import { ENV } from './support/env';

/**
 * Suite: Atenciones
 * Happy path de la "Cola de atenciones" de SIGNO: inicia sesión, abre #/attentions,
 * valida que la cola carga con sus controles y su tabla, y usa el buscador.
 *
 * Requiere QA_USERNAME / QA_PASSWORD (en .env) con acceso al módulo de Atenciones.
 */
const PACIENTE = { documento: '7079765' };

test.describe('Atenciones', () => {
  test('Ver la cola de atenciones y buscar', async ({ page }) => {
    const login = new LoginPage(page);
    const atenciones = new AtencionesPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir la cola de atenciones', async () => {
      await atenciones.goto();
      await atenciones.expectCargado();
    });

    await test.step('Buscar por documento del paciente', async () => {
      await atenciones.buscarYVerificar(PACIENTE.documento);
    });
  });
});
