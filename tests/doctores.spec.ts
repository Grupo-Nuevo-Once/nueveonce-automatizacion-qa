import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { DoctoresPage } from './support/pages/doctores.page';
import { ENV } from './support/env';

test.describe('Doctores', () => {
  test('Ver y buscar doctores', async ({ page }) => {
    const login = new LoginPage(page);
    const doctores = new DoctoresPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir el catálogo de doctores', async () => {
      await doctores.goto();
      await doctores.expectCargado();
    });

    await test.step('Buscar un doctor', async () => {
      await doctores.buscarPrimerDoctorYVerFila();
    });
  });
});
