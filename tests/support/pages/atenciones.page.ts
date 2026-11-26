import { Page, Locator, expect } from '@playwright/test';

/**
 * Page Object de la lista "Cola de atenciones" de SIGNO (staging).
 * Ruta: #/attentions
 *
 * Esta vista NO expone data-testid, así que se usan locators por
 * placeholder / rol / texto (recomendados por Playwright).
 */
export class AtencionesPage {
  readonly page: Page;

  readonly searchInput: Locator; // "Buscar por referencia, nombre o documento"
  readonly nuevaAtencionBtn: Locator;
  readonly estatusDropdown: Locator; // selector "Activas / Cerrada / Cancelada / Todas"
  readonly colaHeading: Locator; // "Cola de atenciones"
  readonly emptyState: Locator; // "Ninguna atención coincide con los filtros."
  readonly limpiarFiltros: Locator;

  constructor(page: Page) {
    this.page = page;

    this.searchInput = page.getByPlaceholder('Buscar por referencia, nombre o documento');
    this.nuevaAtencionBtn = page.getByRole('button', { name: /Nueva atención/i });
    // Nota: el bloque de filtros no expone testid. Este locator es best-effort
    // para futuros tests de filtros; el happy path usa el Estatus por defecto ("Activas").
    this.estatusDropdown = page.locator('div', { hasText: /^Estatus/ }).last();
    this.colaHeading = page.getByText('Cola de atenciones', { exact: false }).first();
    this.emptyState = page.getByText('Ninguna atención coincide con los filtros', { exact: false });
    this.limpiarFiltros = page
      .getByRole('button', { name: /Limpiar filtros/i })
      .or(page.getByText('Limpiar filtros', { exact: true }));
  }

  async goto(): Promise<void> {
    await this.page.goto('/#/attentions');
    await expect(this.colaHeading).toBeVisible({ timeout: 20_000 });
  }

  async abrirNuevaAtencion(): Promise<void> {
    await this.nuevaAtencionBtn.click();
    await this.page.waitForURL(/#\/attentions\/new/);
  }

  /** Escribe en el buscador (debounced) y espera a que la lista reaccione. */
  async buscar(texto: string): Promise<void> {
    await this.searchInput.fill(texto);
    // El buscador aplica con debounce; damos un margen para el refresco.
    await this.page.waitForTimeout(1500);
  }

  /** Cambia el filtro de Estatus (Activas | Cerrada | Cancelada | Todas). */
  async seleccionarEstatus(valor: 'Activas' | 'Cerrada' | 'Cancelada' | 'Todas'): Promise<void> {
    await this.estatusDropdown.click();
    await this.page
      .getByRole('option', { name: valor })
      .or(this.page.getByText(valor, { exact: true }))
      .first()
      .click();
    await this.page.waitForTimeout(1000);
  }

  /**
   * Celda de la tabla cuyo contenido coincide (nombre o documento del paciente).
   *
   * OJO: las filas de datos se renderizan como <button> clicables, NO como
   * role="row" (getByRole('row') solo ve el encabezado). Las celdas sí exponen
   * role="cell", así que validamos por celda — mismo patrón que Citas (listado).
   */
  celdaConTexto(texto: string | RegExp): Locator {
    const patron =
      typeof texto === 'string' ? new RegExp(texto.replace(/\s+/g, '\\s+'), 'i') : texto;
    return this.page.getByRole('table').getByRole('cell', { name: patron });
  }

  /**
   * Busca por documento y verifica que aparece una atención del paciente.
   * La atención recién creada puede tardar unos segundos en indexarse en el
   * buscador, así que reintenta recargando la cola y volviendo a filtrar.
   */
  async verAtencionDePaciente(documento: string, nombre: string | RegExp): Promise<void> {
    const celda = this.celdaConTexto(nombre).first();
    const maxIntentos = 5;
    for (let i = 1; i < maxIntentos; i++) {
      await this.buscar(documento);
      if (await celda.isVisible().catch(() => false)) return;
      // Dale tiempo al backend y recarga la cola (resetea el filtro) antes de reintentar.
      await this.page.waitForTimeout(2500);
      await this.goto();
    }
    await this.buscar(documento);
    await expect(celda).toBeVisible({ timeout: 15_000 });
  }

  /**
   * Abre el detalle de la primera atención cuya fila contenga el texto dado.
   * Las filas de datos son <button> clicables, así que se ubica por botón.
   */
  async abrirAtencion(texto: string | RegExp): Promise<void> {
    await this.page.getByRole('button').filter({ hasText: texto }).first().click();
    await this.page.waitForURL(/#\/attentions\/[0-9a-f-]{8}-/i, { timeout: 15_000 });
  }
}
