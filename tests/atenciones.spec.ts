import { test, expect } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { AtencionesPage } from './support/pages/atenciones.page';
import { NuevaAtencionPage } from './support/pages/nueva-atencion.page';
import { ENV } from './support/env';

/**
 * Suite: Atenciones — Cola de atenciones de SIGNO (staging)
 * Happy path: un operador crea una atención médica para un paciente existente
 * y verifica que la atención queda registrada en la cola.
 *
 * Paciente de prueba (QA, con coberturas válidas en SIGNO):
 *   AUTOPRUEBAS QA — Cédula Nacional 7079765 (V-7079765)
 */
const PACIENTE = {
  documento: '7079765',
  nombreDetalle: /AUTOPRUEBAS/i, // nombre mostrado en el panel "Datos del paciente"
  nombreEnCola: 'AUTOPRUEBAS', // texto que debe aparecer en la fila de la cola
};
// Las coberturas válidas traen "Válida" pegado al nombre → se busca por regex.
const COBERTURA = /GRUPO NUEVE ONCE.*CAPITADO PREMIUM/i;

test.describe('Atenciones', () => {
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
    });

    await test.step('Tipo "Médica" y pre-triaje vienen por defecto', async () => {
      await expect(nueva.tipoMedica).toBeChecked();
      await expect(nueva.vidaEnPeligroNo).toBeChecked();
    });

    await test.step('Buscar al paciente por documento', async () => {
      await nueva.buscarPaciente(PACIENTE.documento);
      await nueva.verificarPaciente(PACIENTE.nombreDetalle);
    });

    await test.step('Seleccionar una cobertura válida', async () => {
      await nueva.seleccionarCobertura(COBERTURA);
    });

    await test.step('Crear la atención', async () => {
      await nueva.crearAtencion();
      // Al crear, el formulario deja la ruta /new.
      await expect(page).not.toHaveURL(/#\/attentions\/new/, { timeout: 20_000 });
    });

    await test.step('Verla en la cola al buscar por documento', async () => {
      await atenciones.goto();
      await atenciones.verAtencionDePaciente(PACIENTE.documento, PACIENTE.nombreEnCola);
    });
  });
});
