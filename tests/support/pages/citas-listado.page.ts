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

  /**
   * Verifica que en la tabla aparece una cita del paciente indicado.
   *
   * La cita que acaba de agendar la suite de Especialistas puede tardar unos
   * segundos en reflejarse en el listado (indexado en el backend). Por eso, si
   * no aparece al primer intento, recarga la página, vuelve a filtrar y reintenta
   * un par de veces antes de darla por ausente.
   *
   * Las filas de datos se renderizan como <button> (fila clicable), no como
   * role=row; el nombre del paciente vive en una celda de la fila.
   */
  async expectCitaDePaciente(nombre: string, documento?: string): Promise<void> {
    const patron = new RegExp(nombre.replace(/\s+/g, '\\s+'), 'i');
    const celda = this.page.getByRole('table').getByRole('cell', { name: patron }).first();

    const maxIntentos = 4;
    for (let intento = 1; intento < maxIntentos; intento++) {
      if (await celda.isVisible().catch(() => false)) return;
      // Dale tiempo al backend y refresca el listado antes de reintentar.
      await this.page.waitForTimeout(3000);
      await this.goto();
      await this.expectCargado();
      if (documento) await this.filtrarPorDocumento(documento);
    }

    // Último intento con aserción explícita (mensaje de error claro si no llega).
    await expect(celda).toBeVisible({ timeout: 15_000 });
  }
}
