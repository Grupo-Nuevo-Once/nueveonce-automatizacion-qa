import { test } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { AtencionesPage } from './support/pages/atenciones.page';
import { NuevaAtencionPage } from './support/pages/nueva-atencion.page';
import { DetalleAtencionPage } from './support/pages/detalle-atencion.page';
import { ENV } from './support/env';
import { PACIENTE, COBERTURA } from './support/atenciones.data';

/**
 * Atenciones — Nueva atención, crear atención e iniciar triaje.
 * Crea una atención médica para AUTOPRUEBAS QA (cobertura Grupo Nueve Once) y,
 * en el detalle de la atención, inicia el triaje.
 *
 * Al crear, SIGNO navega directo al detalle (#/attentions/<uuid>).
 */
test.describe('Atención · Crear atención e iniciar triaje', () => {
  test('Crea una atención médica e inicia el triaje', async ({ page }) => {
    test.setTimeout(180_000);
    const login = new LoginPage(page);
    const atenciones = new AtencionesPage(page);
    const nueva = new NuevaAtencionPage(page);
    const detalle = new DetalleAtencionPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir Nueva atención, identificar paciente y cobertura', async () => {
      await atenciones.goto();
      await atenciones.abrirNuevaAtencion();
      await nueva.buscarPaciente(PACIENTE.documento);
      await nueva.verificarPaciente(PACIENTE.identificacion);
      await nueva.seleccionarCobertura(COBERTURA);
    });

    await test.step('Crear la atención (abre el detalle)', async () => {
      await nueva.crearAtencion();
      await detalle.esperarDetalle();
    });

    await test.step('Iniciar el triaje', async () => {
      await detalle.iniciarTriaje();
      await detalle.esperarTriajeIniciado();
    });
  });
});
