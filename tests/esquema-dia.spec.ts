import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { EsquemaDiaPage } from './support/pages/esquema-dia.page';
import { ENV } from './support/env';

test.describe('Esquema del día', () => {
  test('Ver el esquema del día', async ({ page }) => {
    const login = new LoginPage(page);
    const esquema = new EsquemaDiaPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir el esquema del día y validar los bloques', async () => {
      await esquema.goto();
      await esquema.expectCargado();
    });
  });
});
