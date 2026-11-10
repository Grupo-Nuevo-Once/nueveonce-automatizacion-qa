import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { RegistrarEnSedePage } from './support/pages/registrar-en-sede.page';
import { ENV } from './support/env';

const PACIENTE = { nombre: 'AUTOPRUEBAS QA' };

test.describe('Registrar en sede', () => {
  test('Abrir el formulario y seleccionar paciente', async ({ page }) => {
    const login = new LoginPage(page);
    const registro = new RegistrarEnSedePage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir el formulario de registro en sede', async () => {
      await registro.goto();
      await registro.expectFormulario();
    });

    await test.step('Seleccionar al paciente por nombre', async () => {
      await registro.seleccionarPacientePorNombre(PACIENTE.nombre);
    });
  });
});
