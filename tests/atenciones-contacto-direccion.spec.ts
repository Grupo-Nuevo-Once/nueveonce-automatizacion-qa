import { test, expect } from '@playwright/test';
import { LoginPage } from './support/pages/login.page';
import { NuevaAtencionPage } from './support/pages/nueva-atencion.page';
import { ENV } from './support/env';
import { PACIENTE, COBERTURA, CONTACTO, DIRECCION } from './support/atenciones.data';

/**
 * Atenciones — Nueva atención + contacto + dirección de servicio.
 * Para AUTOPRUEBAS QA (Cédula Nacional 7079765) con cobertura Grupo Nueve Once:
 * agrega un contacto, diligencia la dirección de servicio y la GUARDA.
 * No crea la atención (no pulsa "Crear atención").
 */
test.describe('Atención · Contacto + dirección de servicio', () => {
  test('Agrega contacto, diligencia la dirección de servicio y guarda', async ({ page }) => {
    test.setTimeout(180_000);
    const login = new LoginPage(page);
    const nueva = new NuevaAtencionPage(page);

    await test.step('Iniciar sesión', async () => {
      await login.goto();
      await login.login(ENV.username, ENV.password);
      await login.expectLoggedIn();
    });

    await test.step('Abrir Nueva atención e identificar al paciente', async () => {
      await nueva.goto();
      await nueva.buscarPaciente(PACIENTE.documento);
      await nueva.verificarPaciente(PACIENTE.identificacion);
      await nueva.seleccionarCobertura(COBERTURA);
    });

    await test.step('Agregar un contacto', async () => {
      await nueva.agregarContacto(CONTACTO.valor, CONTACTO.tipo);
      await expect(page.getByLabel('Valor').last()).toHaveValue(CONTACTO.valor);
    });

    await test.step('Diligenciar la dirección de servicio y guardar', async () => {
      await nueva.diligenciarDireccion(DIRECCION);
      await nueva.guardarDireccion();
      await expect(page.getByText(DIRECCION.descripcion)).toBeVisible();
    });
  });
});
