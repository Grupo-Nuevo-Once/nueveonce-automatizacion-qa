import { Page, Locator, expect } from '@playwright/test';
import { irARuta } from '../helpers';

/**
 * Page Object del módulo Especialistas → "Registrar en sede".
 * Ruta: #/appointments/walk-in
 *
 * Formulario "Registro de Consulta en Sede" para registrar la llegada de un
 * paciente a una sede. Campos requeridos: paciente, doctor, sede, especialidad.
 *
 * NOTA: el happy path llega hasta validar el formulario y seleccionar al
 * paciente. NO se envía (REGISTRAR CONSULTA) a propósito, porque crea una
 * consulta real en la cola médica y depende de la disponibilidad del doctor
 * en tiempo real. (El flujo completo puede agregarse como caso aparte.)
 */
export class RegistrarEnSedePage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  get titulo(): Locator {
    return this.page.getByRole('heading', { name: /registro de consulta en sede/i });
  }

  /** Buscador de paciente (funciona por NOMBRE, no por número de cédula). */
  get pacienteInput(): Locator {
    return this.page.getByPlaceholder(/busca por nombre o c[eé]dula/i);
  }

  get botonRegistrar(): Locator {
    return this.page.getByRole('button', { name: /registrar consulta/i });
  }

  async goto(): Promise<void> {
    await irARuta(this.page, '#/appointments/walk-in');
  }

  /** Verifica que el formulario y sus campos requeridos cargaron. */
  async expectFormulario(): Promise<void> {
    await expect(this.titulo).toBeVisible({ timeout: 20_000 });
    await expect(this.page.getByRole('button', { name: /ya est[aá] registrado/i })).toBeVisible();
    await expect(this.pacienteInput).toBeVisible();
    await expect(this.page.getByPlaceholder(/busca al doctor por nombre/i)).toBeVisible();
    await expect(this.page.getByPlaceholder(/elige la sede/i)).toBeVisible();
    await expect(this.page.getByPlaceholder(/busca la especialidad/i)).toBeVisible();
    await expect(this.botonRegistrar).toBeVisible();
  }

  /**
   * Busca al paciente por nombre y lo selecciona del desplegable.
   * (El buscador no encuentra por número de cédula; se usa el nombre.)
   */
  async seleccionarPacientePorNombre(nombre: string): Promise<void> {
    await this.pacienteInput.click();
    // Se busca por el primer término del nombre (el buscador no acepta la cédula).
    await this.pacienteInput.fill(nombre.split(' ')[0]);
    const patron = new RegExp(nombre.replace(/\s+/g, '\\s+'), 'i');
    const opcion = this.page.getByText(patron).first();
    await expect(opcion).toBeVisible({ timeout: 15_000 });
    await opcion.click();
  }
}
