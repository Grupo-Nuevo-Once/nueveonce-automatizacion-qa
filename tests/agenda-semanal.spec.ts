import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { AgendaSemanalPage } from './support/pages/agenda-semanal.page';
import { ENV } from './support/env';

test.describe('Agenda semanal', () => {
  test('Ver la agenda semanal', async ({ page }) => {
    const login = new LoginPage(page);
    const agenda = new AgendaSemanalPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir la agenda semanal y validar el tablero', async () => {
      await agenda.goto();
      await agenda.expectCargado();
    });
  });
});
