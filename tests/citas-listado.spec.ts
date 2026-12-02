import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { CitasPage } from './support/pages/citas-listado.page';
import { ENV } from './support/env';

const PACIENTE = { documento: '7079765', nombre: 'AUTOPRUEBAS QA' };

test.describe('Citas (listado)', () => {
  test('Ver y filtrar el listado de citas', async ({ page }) => {
    const login = new LoginPage(page);
    const citas = new CitasPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir el listado de citas', async () => {
      await citas.goto();
      await citas.expectCargado();
    });

    await test.step('Filtrar por documento del paciente', async () => {
      await citas.filtrarPorDocumento(PACIENTE.documento);
      await citas.expectCitaDePaciente(PACIENTE.nombre, PACIENTE.documento);
    });
  });
});
