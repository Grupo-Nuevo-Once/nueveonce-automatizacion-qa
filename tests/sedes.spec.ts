import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { SedesPage } from './support/pages/sedes.page';
import { ENV } from './support/env';

test.describe('Sedes', () => {
  test('Ver y buscar sedes', async ({ page }) => {
    const login = new LoginPage(page);
    const sedes = new SedesPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir el catálogo de sedes', async () => {
      await sedes.goto();
      await sedes.expectCargado();
    });

    await test.step('Buscar una sede', async () => {
      await sedes.buscarYVerFila('caracas', 'sede caracas');
    });
  });
});
