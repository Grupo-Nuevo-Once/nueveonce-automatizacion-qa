import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { ENV } from './support/env';

/**
 * Suite: Login
 * Primera suite del panel QA de Nueve Once.
 */
test.describe('Login', () => {
  test('Ingresar usuario y clave', async ({ page }) => {
    const login = new LoginPage(page);

    await test.step('Abrir el formulario de login', async () => {
      await login.goto();
    });

    await test.step('Ingresar usuario y clave', async () => {
      await login.login(ENV.username, ENV.password);
    });

    await test.step('Verificar que se llega al Dashboard', async () => {
      await login.expectLoggedIn();
    });
  });
});
