import { test, expect } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { AtencionesPage } from './support/pages/atenciones.page';
import { NuevaAtencionPage } from './support/pages/nueva-atencion.page';
import { ENV } from './support/env';
import { PACIENTE, COBERTURA } from './support/atenciones.data';

/**
 * Atenciones — Nueva atención y crear atención.
 * Crea una atención médica para AUTOPRUEBAS QA (cobertura Grupo Nueve Once) y
 * verifica que queda registrada en la cola.
 */
test.describe('Atención · Crear atención', () => {
  test('Crea una atención médica y la ve en la cola', async ({ page }) => {
    test.setTimeout(180_000);
    const login = new LoginPage(page);
    const atenciones = new AtencionesPage(page);
    const nueva = new NuevaAtencionPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir el formulario de Nueva atención', async () => {
      await atenciones.goto();
      await atenciones.abrirNuevaAtencion();
      await expect(nueva.tipoMedica).toBeChecked();
      await expect(nueva.vidaEnPeligroNo).toBeChecked();
    });

    await test.step('Identificar al paciente y elegir cobertura', async () => {
      await nueva.buscarPaciente(PACIENTE.documento);
      await nueva.verificarPaciente(PACIENTE.identificacion);
      await nueva.seleccionarCobertura(COBERTURA);
    });

    await test.step('Crear la atención', async () => {
      await nueva.crearAtencion();
      await expect(page).not.toHaveURL(/#\/attentions\/new/, { timeout: 20_000 });
    });

    await test.step('Verla en la cola al buscar por documento', async () => {
      await atenciones.goto();
      await atenciones.verAtencionDePaciente(PACIENTE.documento, PACIENTE.nombreEnCola);
    });
  });
});
