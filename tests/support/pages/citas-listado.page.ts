import { Page, Locator, expect } from '@playwright/test';
import { irARuta } from '../helpers';

/**
 * Page Object del módulo Especialistas → "Citas" (listado y filtros).
 * Ruta: #/appointments
 *
 * Pantalla con un panel de filtros (estado, doctor, especialidad, sede,
 * documento del paciente, origen, fechas) y una tabla de citas.
 */
export class CitasPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /** Filtro "DOCUMENTO DEL PACIENTE" (aplica automáticamente al escribir). */
  get documentoInput(): Locator {
    return this.page.getByPlaceholder(/ej\. 12345678/i);
  }

  /** Encabezado de la sección de resultados ("Citas"). */
  get tituloCitas(): Locator {
    // La SPA renderiza una copia oculta (sr-only) del encabezado para lectores
    // de pantalla; nos quedamos solo con el visible.
    return this.page
      .getByRole('heading', { name: 'Citas', exact: true })
      .and(this.page.locator(':not(.sr-only)'));
  }

  async goto(): Promise<void> {
    await irARuta(this.page, '#/appointments');
  }

  /** Verifica que el listado y sus filtros cargaron. */
  async expectCargado(): Promise<void> {
    await expect(this.tituloCitas).toBeVisible({ timeout: 20_000 });
    await expect(this.documentoInput).toBeVisible();
    await expect(this.page.getByRole('columnheader', { name: /paciente/i })).toBeVisible();
  }

  /** Filtra la tabla por el documento del paciente. */
  async filtrarPorDocumento(documento: string): Promise<void> {
    await this.documentoInput.fill(documento);
  }

  /** Verifica que en la tabla aparece una cita del paciente indicado. */
  async expectCitaDePaciente(nombre: string): Promise<void> {
    // Las filas de datos se renderizan como <button> (fila clicable), no como
    // role=row; el nombre del paciente vive en una celda de la fila.
    const patron = new RegExp(nombre.replace(/\s+/g, '\\s+'), 'i');
    await expect(
      this.page.getByRole('table').getByRole('cell', { name: patron }).first(),
    ).toBeVisible({ timeout: 15_000 });
  }
}
