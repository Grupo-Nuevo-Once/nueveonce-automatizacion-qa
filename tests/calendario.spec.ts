import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { CalendarioPage } from './support/pages/calendario.page';
import { ENV } from './support/env';

test.describe('Calendario', () => {
  test('Ver el calendario de citas', async ({ page }) => {
    const login = new LoginPage(page);
    const calendario = new CalendarioPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir el calendario y validar la grilla semanal', async () => {
      await calendario.goto();
      await calendario.expectCargado();
    });

    await test.step('Volver a la semana actual (Hoy)', async () => {
      await calendario.irAHoy();
    });
  });
});
