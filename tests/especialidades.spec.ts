import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { EspecialidadesPage } from './support/pages/especialidades.page';
import { ENV } from './support/env';

test.describe('Especialidades', () => {
  test('Ver y buscar especialidades', async ({ page }) => {
    const login = new LoginPage(page);
    const especialidades = new EspecialidadesPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir el catálogo de especialidades', async () => {
      await especialidades.goto();
      await especialidades.expectCargado();
    });

    await test.step('Buscar una especialidad', async () => {
      await especialidades.buscarYVerFila('Cardio', 'Cardiología');
    });
  });
});
